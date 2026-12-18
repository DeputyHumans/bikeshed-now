// SPDX-License-Identifier: Apache-2.0
// What a pass sends to GitHub, decided without ever overwriting a file there, and how each synced item stands (SPEC §27).

import type { PageReason } from "./classify";
import { PathIndex } from "./directories";
import type { InboundHold } from "./inbound";
import { nameKey } from "./names";

/**
 * The plan compares three states and decides the rest. What Bikeshed holds
 * now is each item's layout; what was last agreed is its record; what GitHub
 * holds now is the branch's files under the mappings. It is pure: no read, no
 * clock, the same answer for the same input however its paths are spelled or
 * ordered, so a pass can plan again after any interruption, and a second plan
 * over the first one's result writes nothing.
 *
 * Per item:
 * - **GitHub changed** a recorded file to something Bikeshed doesn't hold
 *   there (other content, or gone while Bikeshed still has it): held
 *   `changed-on-github`, and nothing of it is written, not even the files
 *   GitHub left alone. It waits for importing. A file GitHub changed to just
 *   what Bikeshed now holds, or deleted where Bikeshed did too, is agreed.
 * - **A file nobody's record names is in the way** of a path that isn't its
 *   own (one it would add or take over, in any letter case, or as a file where
 *   it needs a directory or the other way round): held `taken-on-github`. An
 *   unowned file already holding what it would write is adopted.
 * - **Otherwise** it writes what differs, and deletes the recorded files it
 *   gave up, never a file its record doesn't name nor one another record
 *   that stays still names, nor one it `keeps`: a loose page's other files,
 *   which its record lets go of once it no longer sends them, gone or not.
 *
 * A refused item writes and deletes nothing, and so does a held one: what
 * their records name stays theirs on GitHub, untouched. An item ingest
 * couldn't bring home comes with its `hold`, and is held for it whatever the
 * plan would otherwise say, but for a refusal for its own reasons: it claims
 * where it goes while it waits, as any held item does, and a name clash never
 * takes the place of its reason. A live item with no file it can send is
 * refused `name`, since sending nothing would delete it. A `withheld` item is
 * one that may not be on GitHub at all: it sends nothing, its files there go
 * as a gone item's do, and it stands held for its reason with no record. That
 * outranks everything else that could keep it: a hold ingest gives it, and
 * GitHub's change to it, which its repository's history keeps (ruling R56).
 * An item that `leaves` the tree its record is in, moved out, taken out of its
 * folder or syncing from another tree now, gives up what it recorded the same
 * way, whatever GitHub did to it, and still meets anything in the way of what
 * it sends where it is now (ruling R64). Either one's files at the place
 * GitHub moved it to, `movedTo`, are its record's too, and go with the rest.
 * Any other gone item with such files, one in the Trash, was changed on
 * GitHub, and is held for it (ruling R72), and so is a live item with such
 * files outside where it goes now: Bikeshed moved it while a pass followed
 * GitHub's move of it or of its folder, so Bikeshed's place stands and it
 * waits as changed on both sides, nothing written beside GitHub's copy
 * (ruling R87). A gone item deleted for good (`forgotten`) that GitHub
 * changed is held for nothing, since nothing can restore it: its record
 * lets go of every file it names, each kept on GitHub as it is, so GitHub's
 * copy comes in whole as a new document (ruling 5a-R11).
 *
 * A **conflict** is a hold a pull request carries instead (call 2): a live
 * item whose copy may go to the repository, changed on both sides, a new
 * version or a draft (`draft`) against GitHub's edit, addition or rename
 * (GitHub's change the plan finds, or ingest's hold it marks `pullable`), or
 * never sent, with GitHub's file at exactly a path it would take. One GitHub
 * removed whole, none of its files or its page left there, still waits
 * `changed-on-github` (ruling 5a-R19). It stands
 * `conflict` with the reason it would have waited for, writes nothing to the
 * branch and keeps its record, and its planned item says what a pull request
 * carries (`pull`): what it would send, and the recorded paths it gave up. It
 * stays a hold, words unchanged, in the Trash, with a file over 40 MB, for a
 * loose page's copy, for a name GitHub has in another letter case or as the
 * other kind, for a move on both sides, and while GitHub refused its pull
 * request within the hour (`noPull`). A live one a pull request of
 * Bikeshed's carries already (`pr`) stands `conflict` whatever else, never
 * sent to the branch, until it settles; only a refusal, a withholding or
 * leaving the tree comes before it. One in the Trash, or deleted for good,
 * stands as it would with none, and its pull request is closed (call 7).
 * A partial item's left-out file stays as it was while it stays at a recorded
 * path that nothing it now sends needs, neither updated nor deleted; when the
 * item moves, or its new files need that name or place, the old file goes
 * like any other. Two items wanting one path in any letter case, or a file
 * where the other needs a directory, clash, and one is refused `name-clash`
 * naming the other (`settle` says who).
 */

/**
 * Why an item isn't synced: the send's own reasons, and the holds ingest gives it. `folder-paused` is a document waiting for the
 * paused folder its record is in, wherever it syncs from now (rulings R65, R70). `ignored` is one .bikeshedignore leaves alone,
 * refused like any refusal, so its record stays as it was until the line goes (lib/github/ignore.ts); so is a live one whose record
 * the line leaves alone, moved where it doesn't, that would stand in a conflict no pull request could settle, or be held only by its
 * own copy where its record keeps GitHub's place (`alone`, decision 8, ruling 6a-R20).
 * `shared-file` is a loose page sent in part, its change to a copy of a file another page writes staying in Bikeshed
 * (lib/github/shown.ts).
 */
export type Reason =
  | "changed-on-github"
  | "taken-on-github"
  | "credential"
  | "folder-name"
  | "paths-too-long"
  | "ignored"
  | "name-clash"
  | "too-large"
  | "name"
  | "shared-file"
  | "folder-paused"
  | Withheld
  | InboundHold;

/**
 * Why an item may not be on GitHub at all: `public-repo`, a document listed
 * in a synced folder by somebody other than its owner that isn't public
 * itself, while its repository is (ruling R47).
 */
export type Withheld = "public-repo";

/**
 * Whether a planned item's record stays as it was: held or refused, so what
 * was agreed is untouched. Not a withheld one, whose files go.
 */
export const keepsRecord = (it: Pick<PlannedItem, "state" | "reason">): boolean => (it.state === "held" || it.state === "refused" || it.state === "conflict") && it.reason !== "public-repo";

/** `conflict`: changed on both sides, its copy carried in a pull request rather than over GitHub's (call 2). */
export type ItemState = "synced" | "held" | "refused" | "partial" | "conflict";

/**
 * The reasons that say where GitHub has an item now (`PlannedItem.there`): changed, moved, or its page gone there. A hold of any
 * other reason says it too when its record keeps GitHub's place for a move Bikeshed didn't follow (`PlanItem.moved`).
 */
export const THERE_REASONS: ReadonlySet<string> = new Set(["changed-on-github", "moved-on-github", "page-gone-on-github"]);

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
  /** The folder holding the document, for its mapping's rollup; a gone item's is unknown. */
  folder?: string;
  /** `gone` when it is no longer in a synced tree: trashed, deleted, or moved out. */
  state: "live" | "gone";
  /** A live item's files, by repository path, without any it leaves out. */
  layout?: { paths: PlanFile[] };
  /** Its main repository path: the page's file, or the directory of a directory item. Worked out from its files when absent. */
  path?: string;
  /**
   * A live directory item's: each file GitHub has beneath its directory that it doesn't write, one a unit there would hold, neither
   * left out nor matched by .bikeshedignore (lib/github/send.ts `withBeneath`). Never sent, it is a difference (ruling 5a-R33).
   */
  beneath?: string[];
  version?: string | null;
  /** Nothing of it goes, and what it sent before stays on GitHub untouched. A gone item refused `ignored` deletes nothing either. */
  refuse?: { reason: "credential" | "folder-name" | "paths-too-long" | "ignored"; detail?: string };
  /**
   * The rest goes. `files` are the repository paths left out; one already sent stays as it was while the item stays put and its new
   * files don't need the place. `ignored`: .bikeshedignore matches them, and the send never shows the plan them at all, so one
   * already sent stays as it is wherever the item goes (lib/github/send.ts `leftAlone`). `shared-file`: copies of files another
   * page writes, changed in Bikeshed while GitHub still has what was agreed, which are never sent (lib/github/shown.ts).
   */
  partial?: { reason: "too-large" | "name" | "ignored" | "shared-file"; files: string[] };
  /**
   * Why ingest couldn't bring GitHub's change home, why it waits for a paused folder, or, never sent, why GitHub's pages at its
   * directory are the other kind (`taken-on-github`, ruling 5a-R36): it is held with this reason, writes nothing, and keeps its record.
   * `pullable`: changed on both sides, a change a pull request may carry (call 2). `there`: where the hold finds GitHub has it, beside
   * what its record names there: GitHub's place for one it moved, or a loose page's copies GitHub changed.
   */
  hold?: { reason: InboundHold | "folder-paused" | "taken-on-github"; detail?: string[]; pullable?: true; there?: string[] };
  /** A saved draft of its current version: Bikeshed's change, which the send never carries, and a pull request does (call 3). */
  draft?: true;
  /** A pull request of Bikeshed's, open, carries it, of this kind: live, it stands `conflict`, never sent to the branch (call 5). */
  pr?: "changed" | "taken";
  /** GitHub refused its pull request within the hour: a conflict waits as a hold instead (call 2). */
  noPull?: true;
  /** It may not be on GitHub: given with `state: "gone"`, it goes as a gone item does, and stands held for this reason. */
  withheld?: { reason: Withheld };
  /** It left the tree its record is in: what it recorded goes whatever GitHub did to it, GitHub's history keeping any edit (ruling R64). */
  leaves?: true;
  /**
   * Gone, deleted for good: nothing is left in Bikeshed to settle a change of GitHub's against. One GitHub changed lets its record go
   * and keeps every file it names, as GitHub has it, so GitHub's copy comes in whole as a new document (call 8, ruling 5a-R11); one
   * GitHub left as agreed goes from GitHub as the Trash takes it.
   */
  forgotten?: true;
  /**
   * The repository paths it writes but never deletes: a loose page's files but its page (lib/github/shown.ts), since another page,
   * or a person's own link, may use any of them. One it no longer sends, gone or out of its layout, is let go of: dropped from its
   * record, nothing written for it, and whatever GitHub did to it is no change to wait for.
   */
  keeps?: string[];
  /**
   * Its files at the place GitHub moved it to, by its record's `moved`: a withheld or leaving item's go too (rulings R60, R64), any
   * other gone item's hold it (ruling R72), and so do a live item's outside where it goes now (ruling R87).
   */
  movedTo?: string[];
  /** The place itself, its record's `moved`: a hold names it as where GitHub has it (`PlannedItem.there`), whatever its reason. */
  moved?: string;
  /**
   * Live, its record's place, given here, or its record's page one .bikeshedignore leaves alone (lib/github/inbound.ts
   * `recordLeftAlone`), though it goes to a place the line doesn't (lib/github/send.ts `leftAlone`): ingest plans nothing for such a
   * record, so no pull request carrying it could ever settle. Where it would stand in a conflict, or be held taken-on-github only by
   * its own copy where its record keeps GitHub's place (`movedTo`), it is refused `ignored` instead, at that place, as one there is
   * (decision 8, ruling 6a-R20).
   */
  alone?: string;
}

/** What was last agreed for an item: its files on GitHub, by repository path, and the version they are. */
export interface PlanRecord {
  paths: Record<string, string>;
  version?: string | null;
  /** A loose page's own path (lib/github/shown.ts): its status names it, never the directory of what it writes (ruling 4b-R50). */
  page?: string;
}

export interface PlanInput {
  items: PlanItem[];
  records: Record<string, PlanRecord>;
  /** The branch's blobs under the mappings, by repository path. */
  github: Record<string, string>;
}

/**
 * A file to write, or with `gitSha: null` to delete; an add that moves a
 * deleted file says where it came `from`. `owners` are the items whose state
 * it serves: one, or the giver and the taker of a path handed over.
 */
export interface PlanWrite {
  repoPath: string;
  gitSha: string | null;
  from?: string;
  owners: string[];
}

/** How an item stands once its writes land, and what its record becomes: no paths and no version is no record. */
export interface PlannedItem {
  root: string;
  folder?: string;
  state: ItemState;
  reason?: Reason;
  /** What the reason names: the files changed, taken or left out, the other document, or the refusal's own detail. */
  detail?: string[];
  /**
   * For a reason in `THERE_REASONS`, or a hold whose record keeps GitHub's place (`PlanItem.moved`), where GitHub has it now, which
   * Open on GitHub ↗ may go to: the paths of it GitHub still has, sorted, and none when GitHub removed it whole (ruling 5a-R57).
   */
  there?: string[];
  path: string;
  paths: Record<string, string>;
  version: string | null;
  /**
   * A conflict's: what its pull request carries, `files` each path it would send with its git SHA, and `drop` the recorded paths it
   * gave up, which the pull request deletes (call 3).
   */
  pull?: { kind: "changed" | "taken"; files: Record<string, string>; drop: string[] };
  /** A conflict's pull request's number, once it has one: the send names it from the record, the pulls step once it opens it. */
  pr?: number;
}

/**
 * A page on GitHub under a mapping that doesn't come in (lib/github/arrive.ts): no
 * document holds it, so it has no `docId`. Its `path` is the page, or the
 * directory that accounts for everything beneath it; `folder` is the Bikeshed
 * folder at its directory, or the nearest one above, which its rollup counts
 * it under. Only `unreadable-on-github` and `folder-paused` are `held`: the
 * first comes in later, and the second is a file GitHub moved in from a
 * mapping of the same owner that takes no changes, which its document
 * follows once that mapping does (ruling 5a-R15).
 */
export interface PageEntry {
  root: string;
  path: string;
  state: "refused" | "held";
  reason: PageEntryReason;
  detail?: string[];
  folder?: string;
}

/** Why a page doesn't come in: the classifier's reasons, a name Bikeshed holds, and what bringing it in found. */
export type PageEntryReason =
  | PageReason
  | "taken-in-bikeshed"
  | "credential-on-github"
  | "too-large-on-github"
  | "lfs-on-github"
  | "invalid-on-github"
  | "no-access"
  | "unreadable-on-github"
  | "folder-paused";

/** One entry of a mapping's attention list: a document that isn't synced, or, with no `docId`, a page that doesn't come in. */
export interface Attention {
  root: string;
  docId?: string;
  state: ItemState;
  reason: Reason | PageEntryReason;
  path: string;
  /** A page's: what its reason names. A document's is its status's, read from its planned item. */
  detail?: string[];
  /** A page's folder (`PageEntry.folder`). */
  folder?: string;
}

export interface Plan {
  writes: PlanWrite[];
  items: Record<string, PlannedItem>;
  /** The items that aren't synced, in path order, at most `ATTENTION_CAP` per mapping. */
  attention: Attention[];
  /** Records no item names, which the plan leaves as they are. */
  orphans: string[];
  /**
   * Pairs of items whose old or new paths clash, in any letter case or as a
   * file where the other needs a directory: whatever settles one can turn on
   * the other, so they go to GitHub together. Enough pairs to join each such
   * set, not every pair.
   */
  links: [string, string][];
  /** Settling ran out of rounds: every item still in a clash was refused, and the plan is safe but not the settled one. A bug to log. */
  unsettled: boolean;
}

export interface PlanOptions {
  /** How many rounds settling may take before it gives up; by default four per item and four more. */
  maxRounds?: number;
}

/** How many items a mapping's attention list holds. */
export const ATTENTION_CAP = 50;

/** How many folders a mapping's rollup names. */
export const ROLLUP_FOLDERS_CAP = 500;

const folderOf = (item: PlanItem): { folder?: string } => (item.folder !== undefined ? { folder: item.folder } : {});

/** How many documents need attention: in all, and in each folder beneath the root, its subfolders' counted in it. */
export interface Rollup {
  count: number;
  folders: Record<string, number>;
}

/**
 * Each root's rollup, from every planned item that isn't synced and every page that doesn't come in, never the capped attention
 * list. A folder's count covers its subtree, so an item or a page adds one to its folder and to each ancestor up to, but not
 * including, the root; `parents` names each folder's parent. `folders` keeps the `ROLLUP_FOLDERS_CAP` highest counts, then the
 * lowest ids. A root with nothing to say has no entry.
 */
export function rollupOf(items: Record<string, PlannedItem>, parents: ReadonlyMap<string, string>, pages: readonly PageEntry[] = []): Map<string, Rollup> {
  const counts = new Map<string, { count: number; folders: Map<string, number> }>();
  const standing = [...Object.values(items).filter((it) => it.state !== "synced"), ...pages];
  for (const it of standing) {
    let at = counts.get(it.root);
    if (!at) counts.set(it.root, (at = { count: 0, folders: new Map() }));
    at.count += 1;
    const seen = new Set<string>();
    for (let f = it.folder; f !== undefined && f !== it.root && !seen.has(f); f = parents.get(f)) {
      seen.add(f);
      at.folders.set(f, (at.folders.get(f) ?? 0) + 1);
    }
  }
  const out = new Map<string, Rollup>();
  for (const [root, at] of counts) {
    const kept = [...at.folders].sort((a, b) => b[1] - a[1] || byString(a[0], b[0])).slice(0, ROLLUP_FOLDERS_CAP);
    out.set(root, { count: at.count, folders: Object.fromEntries(kept) });
  }
  return out;
}

type Paths = Map<string, string>;

interface Entry {
  docId: string;
  /** Absent for a record no item names, whose paths stay as they are. */
  item?: PlanItem;
  recorded: Paths;
  recordedKeys: Set<string>;
  /** A loose page's own path, by its record (`PlanRecord.page`). */
  page?: string;
  /** What it would send: a live, unrefused item's layout; nothing for any other. */
  wanted: Paths;
  /** Recorded files it leaves out at the same path, which stay as they were. */
  kept: Paths;
  /** Where it goes: what it keeps and what it sends. */
  target: Paths;
  /** Recorded paths it never deletes (`PlanItem.keeps`). */
  keeps: Set<string>;
  /** Never sent, what GitHub has beneath its directory that it doesn't write (`PlanItem.beneath`): its pull request deletes them (ruling 5a-R33). */
  more?: string[];
}

interface Standing {
  state: "held" | "refused" | "conflict";
  reason: Reason;
  detail: string[];
  /** For a reason in `THERE_REASONS`, or a hold whose record keeps GitHub's place, where GitHub has it now (`PlannedItem.there`). */
  there?: string[];
}

/** One path an item holds or wants, for finding clashes. */
interface Hold {
  docId: string;
  path: string;
  key: string;
  /** How firmly the item's own record names the path: exactly 2, in another case 1, not at all 0. */
  rank: number;
  /** `firm`: a record that stays; `claim`: where an item goes; `given`: a record an item would give up if it goes. */
  tag: "firm" | "claim" | "given";
}

/** Code-unit order, never the locale's, so a plan is the same on every machine. */
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** How paths are compared: as a clone on macOS or Windows compares names, which a whole path's key is segment by segment. */
const keyOf = (path: string) => nameKey(path);

/** Own keys only, so a path called `__proto__` or `constructor` is a path like any other. */
const mapOf = (paths: Record<string, string> | undefined): Paths => new Map(Object.entries(paths ?? {}));

const objectOf = (paths: Paths): Record<string, string> => Object.fromEntries([...paths].sort(([a], [b]) => byString(a, b)));

/** The lowest id, in one pass. */
function minOf(ids: Iterable<string>): string | undefined {
  let lowest: string | undefined;
  for (const id of ids) if (lowest === undefined || id < lowest) lowest = id;
  return lowest;
}

/**
 * Where each node can get to along one edge or more. A node reaches itself
 * only when it shares a strongly connected part with another: a lone node
 * with an edge to itself would not, but `risk`, the graph this is for, never
 * holds one, since an item is never at risk from itself. The graph is cut once
 * into its strongly connected parts (Tarjan's algorithm, without recursion,
 * so a long chain cannot overflow the stack), and each part's reach is
 * worked out once, when first asked for, and shared by every node in it: a
 * dense set of items that all reach each other costs one set, not one walk
 * per item, let alone one per pair.
 */
function reachability(edges: Map<string, Set<string>>): (node: string) => ReadonlySet<string> {
  const nodes = new Set<string>(edges.keys());
  for (const targets of edges.values()) for (const t of targets) nodes.add(t);
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const partOf = new Map<string, number>();
  const parts: string[][] = [];
  const stack: string[] = [];
  const onStack = new Set<string>();
  for (const root of nodes) {
    if (index.has(root)) continue;
    const work: [string, Iterator<string>][] = [];
    const open = (v: string) => {
      index.set(v, index.size);
      low.set(v, index.get(v)!);
      stack.push(v);
      onStack.add(v);
      work.push([v, (edges.get(v) ?? new Set<string>()).values()]);
    };
    open(root);
    while (work.length > 0) {
      const [v, next] = work[work.length - 1];
      const step = next.next();
      if (!step.done) {
        const w = step.value;
        if (!index.has(w)) open(w);
        else if (onStack.has(w)) low.set(v, Math.min(low.get(v)!, index.get(w)!));
        continue;
      }
      work.pop();
      if (work.length > 0) {
        const u = work[work.length - 1][0];
        low.set(u, Math.min(low.get(u)!, low.get(v)!));
      }
      if (low.get(v) === index.get(v)) {
        const members: string[] = [];
        let w: string;
        do {
          w = stack.pop()!;
          onStack.delete(w);
          partOf.set(w, parts.length);
          members.push(w);
        } while (w !== v);
        parts.push(members);
      }
    }
  }
  const after = parts.map(() => new Set<number>());
  for (const [v, targets] of edges) for (const t of targets) if (partOf.get(t) !== partOf.get(v)) after[partOf.get(v)!].add(partOf.get(t)!);
  const reach = new Map<number, Set<string>>();
  const none: ReadonlySet<string> = new Set<string>();
  return (node: string) => {
    const start = partOf.get(node);
    if (start === undefined) return none;
    const todo = [start];
    while (todo.length > 0) {
      const part = todo[todo.length - 1];
      if (reach.has(part)) {
        todo.pop();
        continue;
      }
      const missing = [...after[part]].filter((t) => !reach.has(t));
      if (missing.length > 0) {
        todo.push(...missing);
        continue;
      }
      // A part of more than one node reaches itself (a lone node doesn't, and `risk` has no edge from a node to
      // itself); past it, every part it leads to and all they reach.
      const set = new Set<string>(parts[part].length > 1 ? parts[part] : []);
      for (const t of after[part]) {
        for (const m of parts[t]) set.add(m);
        for (const m of reach.get(t)!) set.add(m);
      }
      reach.set(part, set);
      todo.pop();
    }
    return reach.get(start)!;
  };
}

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

export function planOutbound(input: PlanInput, options: PlanOptions = {}): Plan {
  const github = mapOf(input.github);
  const records = new Map(Object.entries(input.records ?? {}));
  const entries = new Map<string, Entry>();
  /** Refusals the input decides, which nothing lifts. */
  const refused = new Map<string, Standing>();
  /** Holds ingest gives, which come after a refusal and before anything the plan finds. */
  const given = new Map<string, Standing>();
  /** Those of them a pull request may carry: changed on both sides (call 2). */
  const pullable = new Set<string>();

  const entry = (docId: string, item: PlanItem | undefined, wanted: Paths, left: Set<string>): Entry => {
    const recorded = mapOf(records.get(docId)?.paths);
    // A withheld or leaving item's files where GitHub moved them are its record's too, by its `moved`: they go with the rest.
    if (item?.withheld || item?.leaves) for (const p of item.movedTo ?? []) if (!recorded.has(p) && github.has(p)) recorded.set(p, github.get(p)!);
    // A left-out file stays only where nothing the item now sends needs its name or its place.
    const sends = new PathIndex<{ key: string }>();
    if (left.size > 0) for (const p of wanted.keys()) sends.add({ key: keyOf(p) });
    const kept = new Map([...recorded].filter(([p]) => left.has(p) && sends.against(keyOf(p)).length === 0));
    const recordedKeys = new Set([...recorded.keys()].map(keyOf));
    const page = records.get(docId)?.page;
    return { docId, item, recorded, recordedKeys, ...(page !== undefined ? { page } : {}), wanted, kept, target: new Map([...kept, ...wanted]), keeps: new Set(item?.keeps ?? []) };
  };
  for (const item of input.items) {
    if (item.state === "live" && !item.layout) throw new Error(`a live item needs its layout: ${item.docId}`);
    const sending = item.state === "live" && !item.refuse && !item.withheld;
    const wanted: Paths = sending ? new Map(item.layout!.paths.map((f) => [f.repoPath, f.gitSha])) : new Map();
    const left = new Set(sending ? item.partial?.files ?? [] : []);
    entries.set(item.docId, entry(item.docId, item, wanted, left));
    if (item.refuse) {
      refused.set(item.docId, { state: "refused", reason: item.refuse.reason, detail: item.refuse.detail ? [item.refuse.detail] : [] });
    } else if (sending && wanted.size === 0) {
      // Nothing it can send, its page's own name included: sending nothing would delete it, so it waits as it is.
      refused.set(item.docId, { state: "refused", reason: "name", detail: [...(item.partial?.files ?? [])].sort(byString) });
    }
    if (item.hold && !refused.has(item.docId) && !item.withheld && !item.leaves) {
      given.set(item.docId, { state: "held", reason: item.hold.reason, detail: [...(item.hold.detail ?? [])], ...(item.hold.there ? { there: [...item.hold.there] } : {}) });
    }
    if (item.hold?.pullable) pullable.add(item.docId);
  }
  const orphans = [...records.keys()].filter((docId) => !entries.has(docId)).sort(byString);
  for (const docId of orphans) entries.set(docId, entry(docId, undefined, new Map(), new Set()));
  const order = [...entries.keys()].sort(byString);
  const get = (docId: string) => entries.get(docId)!;

  // The files nobody's record names, which no item may replace or stand beside in another case.
  const owned = new Set<string>();
  for (const e of entries.values()) for (const p of e.recorded.keys()) owned.add(p);
  const unowned = new PathIndex<{ key: string; path: string }>();
  for (const g of github.keys()) if (!owned.has(g)) unowned.add({ key: keyOf(g), path: g });

  // Whether an item must wait depends on nothing but its own record, its target and the repository.
  const held = new Map<string, Standing>();
  /** A live item whose copy a pull request may carry: no file over the 40 MB GitHub takes from Bikeshed, and none GitHub refused lately. */
  const carriable = (e: Entry) => e.item!.state === "live" && !e.item!.leaves && !e.item!.noPull && e.item!.partial?.reason !== "too-large";
  /** Changed in Bikeshed since its record: a new version, or a draft of the current one. */
  const ours = (e: Entry) => e.item!.draft === true || (e.item!.version ?? null) !== (records.get(e.docId)?.version ?? null);
  /** What it would wait for, or, changed on both sides and carriable, a conflict for the same reason (call 2). */
  const stand = (reason: Reason, detail: string[], conflict: boolean, there?: string[]): Standing => ({ state: conflict ? "conflict" : "held", reason, detail, ...(there ? { there } : {}) });
  /**
   * Where GitHub has it now, for a reason that says so (`THERE_REASONS`) or a hold whose record keeps GitHub's place, which Open on
   * GitHub ↗ may go to, never a page GitHub would 404 (ruling 5a-R57): each file of its record GitHub still has, but those it only
   * keeps, so a loose page is its page alone (ruling 4b-R50); its files where GitHub moved it (`movedAway`); and what else its hold
   * found GitHub has of it (`also`), GitHub's place for one ingest saw GitHub move or its record keeps, or a loose page's copies
   * GitHub changed. Sorted, once each; none when GitHub removed it whole.
   */
  const thereOf = (e: Entry, movedAway: readonly string[], also: readonly string[] = []): string[] =>
    [...new Set([...[...e.recorded.keys()].filter((p) => github.has(p) && !e.keeps.has(p)), ...movedAway, ...also])].sort(byString);
  /** How an item stands before any clash is settled: held, a conflict, or free to go. */
  const standingOf = (e: Entry): Standing | undefined => {
    // Gone, and not leaving, with files where GitHub moved it: GitHub changed it, as surely as by an edit (ruling R72). Live, with
    // such files outside where it goes now: Bikeshed moved it elsewhere while a pass followed GitHub's move, so it waits as changed
    // on both sides, never sent beside GitHub's copy (ruling R87).
    const going = e.item!.state === "live" ? e.item!.path ?? mainPathOf(e.item!.layout!.paths.map((f) => f.repoPath)) : undefined;
    const elsewhere = (p: string) => going === undefined || (p !== going && !p.startsWith(`${going}/`));
    const movedAway = !e.item!.leaves ? (e.item!.movedTo ?? []).filter((p) => github.has(p) && elsewhere(p)) : [];
    const hold = given.get(e.docId);
    // Ingest's hold a pull request may carry, unless the document moved on both sides, Bikeshed's place against the one GitHub moved it
    // to: a move is no change one carries, and carried at Bikeshed's place, merged, it would leave the document on GitHub twice (ruling
    // R87). Moved on GitHub alone, its pull request changes it where it was, which a merge carries to where GitHub moved it.
    const movedBoth = movedAway.length > 0 && going !== undefined && e.recorded.size > 0 && recordedPath(e, going) !== going;
    if (hold) {
      // A hold whose record keeps GitHub's place for a move Bikeshed didn't follow (`moved`) names that place, whatever its reason:
      // refused for an expiry, for edit rights or for the place itself, or waiting for a paused folder, its own path is one GitHub
      // no longer has.
      const moved = e.item!.moved !== undefined ? [e.item!.moved] : [];
      const placed = THERE_REASONS.has(hold.reason) || moved.length > 0 ? { ...hold, there: thereOf(e, movedAway, [...(hold.there ?? []), ...moved]) } : hold;
      return hold.reason === "changed-on-github" && pullable.has(e.docId) && carriable(e) && ours(e) && !movedBoth ? { ...placed, state: "conflict" } : placed;
    }
    // What it leaves behind goes as it is now on GitHub, whatever GitHub made of it.
    // A file it keeps but no longer sends is let go of, so GitHub's change to it is nothing to wait for.
    const changed = e.item!.leaves
      ? []
      : [...e.recorded].filter(([p, sha]) => github.get(p) !== sha && github.get(p) !== e.target.get(p) && !(e.keeps.has(p) && !e.target.has(p))).map(([p]) => p);
    if (changed.length > 0 || movedAway.length > 0) {
      // Deleted for good, there is nothing to hold: every file its record names stays as GitHub has it, changed or not, since a
      // copy is a whole, and its record lets go of them (ruling 5a-R11).
      if (e.item!.forgotten) {
        for (const p of e.recorded.keys()) e.keeps.add(p);
        return undefined;
      }
      // Removed from GitHub whole, none of its files left there or its page gone, it waits as in 4a: a pull request would put back
      // what GitHub removed, and closing it couldn't keep a copy that isn't there (ruling 5a-R19). A directory that lost some of its
      // files but keeps its place is a conflict.
      const removed = [...e.recorded.keys()].every((p) => !github.has(p)) || (e.page !== undefined && e.recorded.has(e.page) && !github.has(e.page));
      // A move on both sides is no change a pull request carries: it waits (ruling R87).
      return stand("changed-on-github", [...changed, ...movedAway].sort(byString), changed.length > 0 && movedAway.length === 0 && !removed && carriable(e) && ours(e), thereOf(e, movedAway));
    }
    const taken = new Set<string>();
    for (const [p, sha] of e.wanted) {
      // Its own file updated in place adds no name, and an identical file nobody owns is adopted as it stands. Any other
      // path, new or handed over even with the same bytes, meets every unowned file in its way, as it will once its giver
      // has deleted it.
      if (e.recorded.has(p) || (github.get(p) === sha && !owned.has(p))) continue;
      for (const u of unowned.against(keyOf(p))) taken.add(u.path);
    }
    // A record naming no file and no version is a pull request's alone: still never sent.
    const never = e.recorded.size === 0 && (records.get(e.docId)?.version ?? null) === null;
    // Never sent, a directory GitHub has a file more in, which nobody owns: the directory differs, and adopting the rest would agree a
    // copy that lacks it (ruling 5a-R33).
    const more = never ? (e.item!.beneath ?? []).filter((u) => github.has(u) && !e.wanted.has(u) && !owned.has(u)) : [];
    for (const u of more) taken.add(u);
    e.more = more.length > 0 ? more : undefined;
    if (taken.size === 0) return undefined;
    // Never sent, with GitHub's file at exactly a path it takes, or a file more in its directory: a conflict, carried in a pull request
    // from the head, whose settling makes the document GitHub's copy, that file included. In another letter case, or as the other
    // kind, it waits. So does a page of one file whose own path GitHub lacks, a picture it would write taken: closing could never make
    // GitHub's copy the document's, with no page of it there, and a pull request would be let go of and opened again at each close.
    const exact = never && [...taken].every((u) => e.wanted.has(u) || more.includes(u));
    const pageless = going !== undefined && e.wanted.has(going) && !taken.has(going);
    return stand("taken-on-github", [...taken].sort(byString), exact && !pageless && carriable(e));
  };
  for (const docId of order) {
    const e = get(docId);
    // One that may not be there at all goes, whatever GitHub did to it.
    if (!e.item || refused.has(docId) || e.item.withheld) continue;
    const stands = standingOf(e);
    // A live one a pull request carries already stays in it until it settles, never sent to the branch, whatever else would hold it
    // (call 5). One in the Trash or deleted for good stands as it would with none, and the pulls step closes its pull request (call 7).
    // Changed, GitHub's copy is where it stands: with nothing else holding it, what of its record GitHub has, since anything it had
    // where GitHub moved it would have held it.
    const carried: Standing | undefined =
      e.item.pr === "taken" && e.item.state === "live" && !e.item.leaves ? { state: "conflict", reason: "taken-on-github", detail: stands?.detail ?? [] }
      : e.item.pr && e.item.state === "live" && !e.item.leaves ? { state: "conflict", reason: "changed-on-github", detail: stands?.detail ?? [], there: stands?.there ?? thereOf(e, []) }
      : undefined;
    const standing = carried ?? stands;
    if (!standing) continue;
    // Its record left alone by .bikeshedignore, nothing could ever settle a pull request for it: it is left alone, refused `ignored`,
    // writing nothing and keeping its record, and the pulls step closes one open, or lets go of one closed, as for any document that
    // stops syncing (decision 8). So is one only its own copy is in the way of, what a merge left where its record keeps GitHub's
    // place (`movedTo`, ruling 6a-R20), never held taken-on-github by it. It goes once nothing holds it, or picks up from its record
    // once the line goes.
    const ownPlace = e.item.movedTo ?? [];
    const byOwnCopy = standing.reason === "taken-on-github" && standing.detail.length > 0 && standing.detail.every((p) => ownPlace.includes(p));
    if (e.item.alone !== undefined && (standing.state === "conflict" || byOwnCopy)) {
      refused.set(docId, { state: "refused", reason: "ignored", detail: [] });
      continue;
    }
    held.set(docId, standing);
    // A conflict a pull request carries, or one ingest's hold made, comes first as that hold does, before any clash.
    if (carried || given.has(docId)) given.set(docId, standing);
  }

  const { lost, unsettled } = settle(order, get, refused, held, options.maxRounds ?? 4 * (order.length + 1));

  /** An item that goes: named, and neither refused nor held. */
  const writer = (docId: string) => get(docId).item !== undefined && !refused.has(docId) && !lost.has(docId) && !held.has(docId);

  // Who ends at each path among the items that write: a path one gives up and another takes is handed over, never deleted.
  const holders = new Map<string, string>();
  for (const docId of order) if (writer(docId)) for (const p of get(docId).target.keys()) holders.set(p, docId);
  // A path another record still names, of an item that stays, is never deleted: two stale records can name one path.
  const stays = new Set<string>();
  for (const docId of order) if (!writer(docId)) for (const p of get(docId).recorded.keys()) stays.add(p);
  const givers = new Map<string, string[]>();
  for (const docId of order) {
    if (!writer(docId)) continue;
    const e = get(docId);
    for (const p of e.recorded.keys()) if (!e.target.has(p)) push(givers, p, docId);
  }

  const planned = new Map<string, PlanWrite>();
  /** Plans a write, its owners joined with any an earlier item gave the same path (two stale records giving it up). */
  const owning = (repoPath: string, gitSha: string | null, owners: string[]) => {
    const had = planned.get(repoPath)?.owners ?? [];
    planned.set(repoPath, { repoPath, gitSha, owners: [...new Set([...had, ...owners])].sort(byString) });
  };
  for (const docId of order) {
    if (!writer(docId)) continue;
    const e = get(docId);
    const added: string[] = [];
    const removed: string[] = [];
    for (const [p, sha] of e.wanted) {
      if (github.get(p) === sha) continue;
      if (!github.has(p)) added.push(p);
      owning(p, sha, [docId, ...(givers.get(p) ?? [])]);
    }
    for (const p of e.recorded.keys()) {
      // A file it keeps is never deleted: its record lets go of it, and GitHub keeps it for whoever else uses it.
      if (e.target.has(p) || holders.has(p) || stays.has(p) || !github.has(p) || e.keeps.has(p)) continue;
      removed.push(p);
      owning(p, null, [docId]);
    }
    pairMoves(e, added, removed, planned);
  }

  const items: Record<string, PlannedItem> = {};
  for (const docId of order) {
    const e = get(docId);
    const item = e.item;
    if (!item) continue;
    const files = item.state === "live" ? item.layout!.paths.map((f) => f.repoPath) : [...e.recorded.keys()];
    const going = item.path ?? mainPathOf(files);
    const loser = lost.get(docId);
    const stands: Standing | undefined =
      refused.get(docId) ?? given.get(docId) ?? (loser !== undefined ? { state: "refused", reason: "name-clash", detail: [loser] } : held.get(docId));
    if (item.withheld && !refused.has(docId)) {
      items[docId] = { root: item.root, ...folderOf(item), path: going, state: "held", reason: item.withheld.reason, paths: objectOf(e.target), version: null };
    } else if (stands) {
      const detail = stands.detail.length > 0 ? { detail: stands.detail } : {};
      // Only a reason that says where GitHub has it, or a hold that names GitHub's place by its record's `moved`, carries one.
      const there = stands.there !== undefined ? { there: stands.there } : {};
      // Refused for its record left alone, it is where that record has it (`alone`), as one refused at that place is.
      const path = (stands.reason === "ignored" ? item.alone : undefined) ?? recordedPath(e, item.path) ?? going;
      // What its pull request carries: where it would go now, and what of its record it gave up, as a write would delete it.
      const pull =
        stands.state === "conflict" && item.state === "live"
          ? {
              pull: {
                kind: stands.reason === "taken-on-github" ? ("taken" as const) : ("changed" as const),
                files: objectOf(e.wanted),
                // Bikeshed's copy of a directory GitHub has a file more in lacks that file: its pull request deletes it (ruling 5a-R33).
                drop: [...[...e.recorded.keys()].filter((p) => !e.target.has(p) && !e.keeps.has(p)), ...(e.more ?? [])].sort(byString),
              },
            }
          : {};
      items[docId] = { root: item.root, ...folderOf(item), path, state: stands.state, reason: stands.reason, ...detail, ...there, paths: objectOf(e.recorded), version: records.get(docId)?.version ?? null, ...pull };
    } else if (item.state === "gone") {
      items[docId] = { root: item.root, path: going, state: "synced", paths: {}, version: null };
    } else if (item.partial) {
      const detail = [...item.partial.files].sort(byString);
      items[docId] = { root: item.root, ...folderOf(item), path: going, state: "partial", reason: item.partial.reason, detail, paths: objectOf(e.target), version: item.version ?? null };
    } else {
      items[docId] = { root: item.root, ...folderOf(item), path: going, state: "synced", paths: objectOf(e.target), version: item.version ?? null };
    }
  }

  const attention = attentionOf(items);

  // Items whose old or new paths clash travel together, whatever was decided about them.
  const touched = new PathIndex<{ key: string; docId: string }>();
  for (const docId of order) {
    const e = get(docId);
    if (!e.item) continue;
    const layout = e.item.state === "live" ? e.item.layout!.paths.map((f) => f.repoPath) : [];
    for (const p of new Set([...e.recorded.keys(), ...layout])) touched.add({ key: keyOf(p), docId });
  }
  const leader = new Map<string, string>();
  /** The lowest id of an item's set, every step on the way pointed straight at it. */
  const lead = (d: string): string => {
    let top = d;
    while ((leader.get(top) ?? top) !== top) top = leader.get(top)!;
    for (let at = d; at !== top; ) {
      const up = leader.get(at)!;
      leader.set(at, top);
      at = up;
    }
    return top;
  };
  touched.joinClashing((x, y) => {
    const [a, b] = [lead(x.docId), lead(y.docId)].sort(byString);
    if (a !== b) leader.set(b, a);
  });
  const links: [string, string][] = order.filter((d) => get(d).item && lead(d) !== d).map((d) => [lead(d), d]);

  return { writes: [...planned.values()].sort((a, b) => byString(a.repoPath, b.repoPath)), items, attention, orphans, links, unsettled };
}

/**
 * Each mapping's attention list: every planned item that isn't synced and
 * every page that doesn't come in, in path order, a page before a document at
 * the same path, at most `ATTENTION_CAP` per mapping. The rollup counts them
 * all (`rollupOf`).
 */
export function attentionOf(items: Record<string, PlannedItem>, pages: readonly PageEntry[] = []): Attention[] {
  const byRoot = new Map<string, Attention[]>();
  for (const [docId, it] of Object.entries(items)) {
    if (it.state !== "synced") push(byRoot, it.root, { root: it.root, docId, state: it.state, reason: it.reason!, path: it.path });
  }
  for (const p of pages) {
    push(byRoot, p.root, { root: p.root, state: p.state, reason: p.reason, path: p.path, ...(p.detail ? { detail: [...p.detail] } : {}), ...(p.folder !== undefined ? { folder: p.folder } : {}) });
  }
  const attention: Attention[] = [];
  for (const root of [...byRoot.keys()].sort(byString)) {
    const list = byRoot.get(root)!.sort((a, b) => byString(a.path, b.path) || byString(a.docId ?? "", b.docId ?? ""));
    attention.push(...list.slice(0, ATTENTION_CAP));
  }
  return attention;
}

/**
 * Settles every name clash, and answers each refused item with the one it
 * names. Two items clash when a path of one, in any letter case, is a path
 * of the other, or where the other needs a directory; a clash between two
 * different paths that each item's record already names exactly is how the
 * repository already is, and refuses neither.
 *
 * - A record that stays (an item refused, held, or named by no item) keeps
 *   its paths against every item that wants one.
 * - Between two items that want clashing paths, the one whose record names
 *   its path keeps it: exactly before in another case, then the lower id.
 *   That one holds the path at the end whatever happens to it: where it goes
 *   if it writes, its record if it doesn't.
 * - Otherwise the lower id keeps it, but only once that is sure to last.
 *   An item that wants a path another item is giving up, while beating that
 *   item to somewhere else, is the one refused: the other can only move once
 *   it loses nothing, and if it can't move its record stays where the first
 *   wants to go. An item whose claim could still be undone by a record that
 *   may yet stay waits until it can't.
 *
 * A held item keeps its claims: it is waiting for GitHub, not giving up
 * where it goes, so a newcomer it beats stays refused and the person sees
 * one reason to fix rather than a path passed to another document.
 *
 * Each round refuses only what holds whatever comes after, so the result
 * never depends on the order paths sort in. When nothing sure is left, the
 * lowest id keeps its clashes. A last check names, for every refusal, the
 * lowest id that holds a clashing path at the end, so a second pass names
 * the same one, and lifts a refusal nobody answers for, and settles again.
 *
 * Settling that runs out of rounds is a bug, but must not stop the pass,
 * which would be retried for ever: every item still in a clash is refused,
 * so whatever is written clashes with nothing, and the plan says so.
 */
function settle(
  order: string[],
  get: (docId: string) => Entry,
  refused: Map<string, Standing>,
  held: Map<string, Standing>,
  maxRounds: number,
): { lost: Map<string, string>; unsettled: boolean } {
  const lost = new Map<string, string>();
  const claimer = (d: string) => get(d).item !== undefined && !refused.has(d) && !lost.has(d);
  const contender = (d: string) => claimer(d) && !held.has(d);
  const firm = (d: string) => !claimer(d) || held.has(d);
  /** One path of an item, with how firmly its own record names it: exactly 2, in another case 1, not at all 0. */
  const hold = (docId: string, path: string, tag: Hold["tag"]): Hold => {
    const e = get(docId);
    const key = keyOf(path);
    return { docId, path, key, tag, rank: e.recorded.has(path) ? 2 : e.recordedKeys.has(key) ? 1 : 0 };
  };
  /** Two different paths each record names exactly: a clash the repository already has. */
  const already = (a: Hold, b: Hold) => a.path !== b.path && a.rank === 2 && b.rank === 2;

  /**
   * What each item holds, given who is refused so far: where it goes, its
   * record, or both while it waits; and, while settling, the records items
   * would give up if they go.
   */
  const indexOf = (given: boolean) => {
    const index = new PathIndex<Hold>();
    for (const docId of order) {
      const e = get(docId);
      if (firm(docId)) for (const p of e.recorded.keys()) index.add(hold(docId, p, "firm"));
      if (claimer(docId)) for (const p of e.target.keys()) index.add(hold(docId, p, "claim"));
      if (given && contender(docId)) for (const p of e.recorded.keys()) if (!e.target.has(p)) index.add(hold(docId, p, "given"));
    }
    return index;
  };

  /** The items that hold, at the end, a path clashing with where `loser` would go. */
  const answering = (loser: string, final: PathIndex<Hold>) => {
    const by = new Set<string>();
    for (const p of get(loser).target.keys()) {
      const mine = hold(loser, p, "claim");
      for (const other of final.against(mine.key)) if (other.docId !== loser && !already(mine, other)) by.add(other.docId);
    }
    return by;
  };

  /** Out of rounds: refuse every item still in a clash, with a record that stays or another's claim, until none is. */
  const force = () => {
    for (let clashing = true; clashing; ) {
      const index = indexOf(false);
      const found = new Map<string, string>();
      for (const docId of order) {
        if (!claimer(docId)) continue;
        const against = new Set<string>();
        for (const p of get(docId).target.keys()) {
          const mine = hold(docId, p, "claim");
          for (const other of index.against(mine.key)) if (other.docId !== docId && !already(mine, other)) against.add(other.docId);
        }
        if (against.size > 0) found.set(docId, minOf(against)!);
      }
      for (const [loser, other] of found) lost.set(loser, other);
      clashing = found.size > 0;
    }
    const final = indexOf(false);
    for (const loser of [...lost.keys()]) {
      const lowest = minOf(answering(loser, final));
      if (lowest !== undefined) lost.set(loser, lowest);
    }
    return { lost, unsettled: true };
  };

  for (let round = 0; ; round++) {
    if (round >= maxRounds) return force();
    const index = indexOf(true);
    const firmBy = new Map<string, Set<string>>();
    const recordBy = new Map<string, Set<string>>();
    const idBy = new Map<string, Set<string>>();
    const idBeats = new Map<string, Set<string>>();
    const risk = new Map<string, Set<string>>();
    const note = (map: Map<string, Set<string>>, a: string, b: string) => (map.get(a) ?? map.set(a, new Set()).get(a)!).add(b);
    for (const docId of order) {
      if (!claimer(docId)) continue;
      for (const p of get(docId).target.keys()) {
        const mine = hold(docId, p, "claim");
        for (const other of index.against(mine.key)) {
          if (other.docId === docId || already(mine, other)) continue;
          const [theirs, ours] = [other.rank, mine.rank];
          if (other.tag === "firm") note(firmBy, docId, other.docId);
          else if (other.tag === "given") note(risk, docId, other.docId);
          else if (theirs > ours || (theirs === ours && theirs > 0 && other.docId < docId)) note(recordBy, docId, other.docId);
          else if (theirs === 0 && ours === 0) note(other.docId < docId ? idBy : idBeats, docId, other.docId);
        }
      }
    }
    const refuse = (found: Map<string, string>) => {
      for (const [loser, winner] of found) lost.set(loser, winner);
      return found.size > 0;
    };
    const named = (by: Map<string, Set<string>>, pick: (d: string, ids: Set<string>) => string | undefined) => {
      const found = new Map<string, string>();
      for (const docId of order) {
        const ids = by.get(docId);
        const winner = claimer(docId) && ids ? pick(docId, ids) : undefined;
        if (winner !== undefined) found.set(docId, winner);
      }
      return found;
    };
    // A record that stays, then a record that holds the path: both hold whatever comes after.
    if (refuse(named(firmBy, (_, ids) => minOf(ids)))) continue;
    if (refuse(named(recordBy, (_, ids) => minOf(ids)))) continue;
    // Beating an item to somewhere while wanting the place it is leaving, or a place that can only free up once
    // it has left: the one that leaves keeps both.
    // Each round works the chains out once, never per candidate: a dense clash set would otherwise cost n⁴.
    const leaving = reachability(risk);
    if (refuse(named(idBeats, (d, ids) => {
      const ahead = leaving(d);
      return minOf([...ids].filter((c) => ahead.has(c)));
    }))) continue;
    // Items sure to write: beaten by nobody, and every record that could stay in their way is an item sure to write too.
    // Whatever can reach, along records given up, an item that is not sure to write, is not sure either.
    const sure = new Set(order.filter((d) => contender(d) && !idBy.has(d)));
    const towards = new Map<string, string[]>();
    for (const [d, cs] of risk) for (const c of cs) push(towards, c, d);
    const unsure = [...towards.keys()].filter((c) => !sure.has(c));
    while (unsure.length > 0) for (const d of towards.get(unsure.pop()!) ?? []) if (sure.delete(d)) unsure.push(d);
    const safe = new Set(order.filter((w) => claimer(w) && !idBy.has(w) && [...(risk.get(w) ?? [])].every((c) => sure.has(c))));
    if (refuse(named(idBy, (_, ids) => minOf([...ids].filter((w) => safe.has(w)))))) continue;
    // Nothing sure is left: the lowest id that beats another keeps its clashes, and the check below answers for it.
    const first = order.find((d) => claimer(d) && !idBy.has(d) && idBeats.has(d));
    if (first !== undefined) {
      refuse(new Map([...idBeats.get(first)!].filter(claimer).map((loser) => [loser, first])));
      continue;
    }
    // Every refusal names the lowest id holding something it clashes with at the end, or it is lifted and settled again.
    const final = indexOf(false);
    let lifted = false;
    for (const loser of [...lost.keys()]) {
      const lowest = minOf(answering(loser, final));
      if (lowest !== undefined) lost.set(loser, lowest);
      else {
        lost.delete(loser);
        lifted = true;
      }
    }
    if (!lifted) return { lost, unsettled: false };
  }
}

/** The main path an item's record names: where it is on GitHub now, which a held or refused item stays at. */
function recordedPath(e: Entry, going: string | undefined): string | undefined {
  const paths = [...e.recorded.keys()];
  if (paths.length === 0) return undefined;
  if (going !== undefined && (e.recorded.has(going) || paths.some((p) => p.startsWith(going + "/")))) return going;
  // A loose page is its page, wherever else the files it writes are (ruling 4b-R50).
  if (e.page !== undefined && e.recorded.has(e.page)) return e.page;
  if (paths.length > 1) return mainPathOf(paths);
  // One recorded file: a directory item keeps its page at the same place inside wherever it moved.
  if (going !== undefined) {
    for (const p of e.wanted.keys()) {
      if (!p.startsWith(going + "/")) continue;
      const inside = p.slice(going.length + 1);
      if (paths[0].endsWith("/" + inside)) return paths[0].slice(0, -(inside.length + 1));
    }
  }
  return paths[0];
}

/** The last segment of a path. */
const baseOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/**
 * Pairs adds with deletes of one name, the nearest place first: those that
 * share the most of their last segments, since a moved file keeps its place
 * inside what moved, then in path order. A tree of the paths read from their
 * ends, taken from its deepest places up: what is left at a place shares
 * exactly the segments down to it, so nothing is compared with everything.
 */
function nearestPairs(added: string[], removed: string[]): [add: string, del: string][] {
  interface End { above: End | null; next: Map<string, End>; adds: string[]; dels: string[] }
  const endOf = (above: End | null): End => ({ above, next: new Map(), adds: [], dels: [] });
  const ends = [endOf(null)];
  const at = (path: string): End => {
    let end = ends[0];
    for (const segment of path.split("/").reverse()) {
      let next = end.next.get(segment);
      if (!next) {
        end.next.set(segment, (next = endOf(end)));
        ends.push(next);
      }
      end = next;
    }
    return end;
  };
  for (const p of added) at(p).adds.push(p);
  for (const p of removed) at(p).dels.push(p);
  /** The two lists as one, the shorter put into the longer. */
  const both = (a: string[], b: string[]) => {
    const [short, long] = a.length < b.length ? [a, b] : [b, a];
    for (const p of short) long.push(p);
    return long;
  };
  const pairs: [string, string][] = [];
  for (const end of ends.reverse()) {
    const n = Math.min(end.adds.length, end.dels.length);
    if (n > 0) {
      end.adds.sort(byString);
      end.dels.sort(byString);
      for (let i = 0; i < n; i++) pairs.push([end.adds[i], end.dels[i]]);
      end.adds = end.adds.slice(n);
      end.dels = end.dels.slice(n);
    }
    if (!end.above) continue;
    end.above.adds = both(end.above.adds, end.adds);
    end.above.dels = both(end.above.dels, end.dels);
  }
  return pairs;
}

/**
 * Says which of an item's adds move a file it deleted, for the commit's
 * words; git needs only the delete and the add. A file of the same content
 * pairs with the deleted one nearest its place, so a directory that moved
 * pairs file by file; a page that was alone before and after pairs whatever
 * it holds, so a move and an edit in one pass still read as a move. Files are
 * bucketed by content and name, so a large directory pairs in linear time.
 */
function pairMoves(e: Entry, added: string[], removed: string[], writes: Map<string, PlanWrite>) {
  if (added.length === 0 || removed.length === 0) return;
  const paired = new Set<string>();
  const pair = (add: string, del: string) => {
    writes.get(add)!.from = del;
    paired.add(add);
    paired.add(del);
  };
  // Same content and name, nearest place first.
  const gone = new Map<string, string[]>();
  for (const del of removed) push(gone, `${e.recorded.get(del)}/${baseOf(del)}`, del);
  const come = new Map<string, string[]>();
  for (const add of added) push(come, `${e.wanted.get(add)}/${baseOf(add)}`, add);
  for (const [name, adds] of come) for (const [add, del] of nearestPairs(adds, gone.get(name) ?? [])) pair(add, del);
  // Same content under another name, in path order.
  const bySha = new Map<string, string[]>();
  for (const del of [...removed].sort(byString)) if (!paired.has(del)) push(bySha, e.recorded.get(del)!, del);
  for (const add of [...added].sort(byString)) {
    if (paired.has(add)) continue;
    const del = bySha.get(e.wanted.get(add)!)?.shift();
    if (del !== undefined) pair(add, del);
  }
  if (e.wanted.size === 1 && e.recorded.size === 1 && added.length === 1 && removed.length === 1 && !paired.has(added[0])) {
    writes.get(added[0])!.from = removed[0];
  }
}

/**
 * The items that must go to GitHub in one commit: an item's writes are never
 * split, and items whose old or new paths clash travel together (a giver and
 * a taker, a file going where a directory was, a clash settled through
 * another's record), so no commit leaves GitHub, or any item's state, where
 * no plan would put it. A commit carries whole groups; a group whose items
 * write nothing needs no commit at all.
 */
export function commitGroups(plan: Plan): string[][] {
  const parent = new Map<string, string>();
  const find = (d: string): string => {
    let root = d;
    while (parent.get(root) !== root) root = parent.get(root)!;
    parent.set(d, root);
    return root;
  };
  const union = (a: string, b: string) => {
    const [x, y] = [find(a), find(b)].sort(byString);
    parent.set(y, x);
  };
  for (const docId of Object.keys(plan.items)) parent.set(docId, docId);
  for (const w of plan.writes) for (const o of w.owners) if (!parent.has(o)) parent.set(o, o);
  const index = new PathIndex<{ key: string; owner: string }>();
  for (const w of plan.writes) {
    for (const o of w.owners.slice(1)) union(w.owners[0], o);
    index.add({ key: keyOf(w.repoPath), owner: w.owners[0] });
  }
  for (const w of plan.writes) for (const other of index.against(keyOf(w.repoPath))) union(w.owners[0], other.owner);
  for (const [a, b] of plan.links) {
    for (const d of [a, b]) if (!parent.has(d)) parent.set(d, d);
    union(a, b);
  }
  const groups = new Map<string, string[]>();
  for (const docId of [...parent.keys()].sort(byString)) push(groups, find(docId), docId);
  return [...groups.values()].sort((a, b) => byString(a[0], b[0]));
}
