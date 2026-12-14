// SPDX-License-Identifier: Apache-2.0
// Reading the branch: its head, each mapping's own part of its tree, and what GitHub's compare says changed between two commits (SPEC §27).

/**
 * A pass never reads the branch's whole tree: a repository far larger than
 * what is mapped would be over GitHub's listing limit, and none of it is
 * Bikeshed's to read. Each mapping's path is walked from the head's tree one
 * segment at a time, each a plain listing of one directory, and only the
 * directory it names is read whole, with `?recursive=1`. A tree is read once
 * a call by its SHA, so mappings under one parent share its reads.
 *
 * Every entry that is not a directory stands at its full repository path,
 * whatever it is: a blob of any mode, a link (`120000`) or a submodule (type
 * `commit`). What to leave alone is the plan's to decide, never the reader's,
 * so nothing is ever written over one. A blob or a submodule where a segment
 * of a mapping's path should be a directory ends its walk, and stands at its
 * own path, so the plan sees it in the way.
 *
 * A clone on macOS or Windows takes `Docs` and `docs`, or a name with an
 * accent of its own and with a combining one, for one name (`nameKey`). So at
 * each segment the walk follows every spelling the directory holds of it, and
 * reads every directory the mapping's path names in any of them, each by its
 * own spelling: a file there stands at its own path, and the plan holds a
 * document it would collide with in a clone. Nothing else beside is read.
 */

import { GithubError, type GithubApi } from "./client";
import { branchPath } from "./connect";
import { nameKey } from "./names";

/**
 * Why a pass can't go on with the branch: a write GitHub refused for good, a
 * branch it can't show whole, or a .bikeshedignore too large to say what to
 * leave alone (lib/github/ignore.ts).
 */
export type PauseReason = "write-refused" | "tree-too-large" | "branch-gone" | "read-refused" | "ignore-too-large";

/** The pauses reading the branch makes: each ends on the next pass that reads the branch whole, its .bikeshedignore within the limit. */
export const READ_PAUSES: readonly string[] = ["tree-too-large", "branch-gone", "read-refused", "ignore-too-large"];

/** GitHub refused what this cycle sends, or can't show the branch whole: the connection pauses with `reason`. */
export class Paused extends Error {
  readonly reason: PauseReason;
  /** GitHub's status, for a refusal. */
  readonly status?: number;
  constructor(reason: PauseReason, status?: number) {
    super(`outbound paused: ${reason}`);
    this.name = "Paused";
    this.reason = reason;
    if (status !== undefined) this.status = status;
  }
}

/** One entry of a tree that is not a directory. */
export interface TreeEntry {
  sha: string;
  mode: string;
  type: "blob" | "commit";
  /** A blob's size in bytes, as GitHub lists it: what ingest weighs a file by before reading it. */
  size?: number;
}

/** A mapping's part of the branch: what lies beneath its path, by full repository path, whether its path is a directory, and that directory's SHA. */
export interface TreeView {
  entries: Map<string, TreeEntry>;
  folder: boolean;
  /** The SHA git names the directory at the path as spelled by, which changes with anything beneath it and nothing else; null when it is none. */
  tree: string | null;
}

const route = (repoId: number | string) => `/repositories/${encodeURIComponent(String(repoId))}`;

/** A lasting refusal: GitHub won't answer this however often it is asked. Anything else is thrown for the trigger to retry. */
const lasting = (error: unknown): error is GithubError => error instanceof GithubError && error.permanent;

/** The branch's head commit and its tree, or null when GitHub has no such branch. A lasting refusal pauses `read-refused`. */
export async function readHead(api: GithubApi, repoId: number | string, branch: string): Promise<{ sha: string; tree: string } | null> {
  let found: { commit?: { sha?: unknown; commit?: { tree?: { sha?: unknown } } } } | null;
  try {
    found = await api.get(`${route(repoId)}/branches/${branchPath(branch)}`);
  } catch (error) {
    if (error instanceof GithubError && error.status === 404) return null;
    if (lasting(error)) throw new Paused("read-refused", error.status);
    throw error;
  }
  const sha = found?.commit?.sha;
  const tree = found?.commit?.commit?.tree?.sha;
  if (typeof sha !== "string" || typeof tree !== "string" || sha === "" || tree === "") throw new GithubError("GitHub named no head for the branch", 0, false);
  return { sha, tree };
}

interface Listed {
  path: string;
  sha: string;
  mode: string;
  type: string;
  size?: number;
}

/**
 * One tree's listing, plain or whole. One GitHub truncates, or whose listing
 * is over the client's cap, can't be seen whole: `tree-too-large`. A lasting
 * refusal is `read-refused`.
 */
async function listTree(api: GithubApi, repoId: number | string, sha: string, recursive: boolean): Promise<Listed[]> {
  let listed: { tree?: unknown; truncated?: unknown } | null;
  try {
    listed = await api.get(`${route(repoId)}/git/trees/${encodeURIComponent(sha)}${recursive ? "?recursive=1" : ""}`);
  } catch (error) {
    if (error instanceof GithubError && error.tooLarge) throw new Paused("tree-too-large");
    if (lasting(error)) throw new Paused("read-refused", error.status);
    throw error;
  }
  if (!Array.isArray(listed?.tree)) throw new GithubError("GitHub listed no tree", 0, false);
  if (listed.truncated === true) throw new Paused("tree-too-large");
  const out: Listed[] = [];
  for (const e of listed.tree as { path?: unknown; type?: unknown; sha?: unknown; mode?: unknown; size?: unknown }[]) {
    if (e && typeof e.path === "string" && typeof e.sha === "string" && typeof e.type === "string") {
      const size = typeof e.size === "number" && Number.isSafeInteger(e.size) && e.size >= 0 ? { size: e.size } : {};
      out.push({ path: e.path, sha: e.sha, mode: String(e.mode ?? ""), type: e.type, ...size });
    }
  }
  return out;
}

const standing = (e: Listed): TreeEntry | null =>
  e.type === "blob" || e.type === "commit" ? { sha: e.sha, mode: e.mode, type: e.type, ...(e.type === "blob" && e.size !== undefined ? { size: e.size } : {}) } : null;

/** Lists a tree, plain or whole, each once by its SHA for as long as it is kept. */
export type TreeLister = (sha: string, recursive: boolean) => Promise<Listed[]>;

/** A tree lister for one repository, which reads each tree once, plain or whole, by its SHA. */
export function treeLister(api: GithubApi, repoId: number | string): TreeLister {
  const read = new Map<string, Promise<Listed[]>>();
  return (sha, recursive) => {
    const key = `${sha}${recursive ? "?recursive=1" : ""}`;
    let got = read.get(key);
    if (!got) read.set(key, (got = listTree(api, repoId, sha, recursive)));
    return got;
  };
}

/** The entry that is not a directory standing directly in a tree under exactly `name`, from the tree's plain listing; undefined when there is none. */
export async function entryIn(list: TreeLister, tree: string, name: string): Promise<TreeEntry | undefined> {
  const e = (await list(tree, false)).find((x) => x.path === name);
  return (e && standing(e)) ?? undefined;
}

/**
 * Each mapping's part of the branch whose head tree is `rootTree`, by its
 * path (`""` for the root, which reads the root tree whole). Each path is
 * walked one segment at a time, in every spelling a clone would take for it,
 * and each directory it names read whole. `folder` says whether the path as
 * spelled is a directory. A segment that isn't there in any spelling leaves
 * the mapping nothing; one that is a blob or a submodule ends that walk, and
 * stands at its own path. A tree too large to read whole, or that GitHub
 * refuses, throws `Paused`. `list` shares its reads with whoever else lists
 * a tree of the same head.
 */
export async function readMappingTrees(api: GithubApi, repoId: number | string, rootTree: string, paths: string[], list: TreeLister = treeLister(api, repoId)): Promise<Map<string, TreeView>> {
  const out = new Map<string, TreeView>();
  for (const path of paths) {
    if (out.has(path)) continue;
    out.set(path, await viewOf(path, rootTree, list));
  }
  return out;
}

const under = (at: string, name: string) => (at === "" ? name : `${at}/${name}`);

async function viewOf(path: string, rootTree: string, list: TreeLister): Promise<TreeView> {
  const segments = path === "" ? [] : path.split("/");
  const entries = new Map<string, TreeEntry>();
  /** The directories the walk has reached, each by its own spelling of the path so far. */
  let reached: { sha: string; at: string }[] = [{ sha: rootTree, at: "" }];
  for (const segment of segments) {
    const key = nameKey(segment);
    const next: { sha: string; at: string }[] = [];
    for (const dir of reached) {
      for (const e of await list(dir.sha, false)) {
        if (nameKey(e.path) !== key) continue;
        if (e.type === "tree") {
          next.push({ sha: e.sha, at: under(dir.at, e.path) });
          continue;
        }
        const entry = standing(e);
        if (entry) entries.set(under(dir.at, e.path), entry);
      }
    }
    reached = next;
  }
  for (const dir of reached) {
    for (const e of await list(dir.sha, true)) {
      const entry = standing(e);
      if (entry) entries.set(under(dir.at, e.path), entry);
    }
  }
  const own = reached.find((dir) => dir.at === path);
  return { entries, folder: own !== undefined, tree: own?.sha ?? null };
}

/**
 * Whether `head` is `base` or descends from it, as GitHub's compare says:
 * `ahead` or `identical`. A lasting refusal, a base GitHub doesn't know among
 * them, says no; anything else is thrown.
 */
export async function descendsFrom(api: GithubApi, repoId: number | string, base: string, head: string): Promise<boolean> {
  return (await descent(api, repoId, base, head)) === "descends";
}

/**
 * How `head` stands to `base`, as GitHub's compare says: `descends`, `head`
 * is `base` or descends from it (`ahead` or `identical`); `not`, it doesn't
 * (`behind` or `diverged`); `unknown`, GitHub can't say, for good (a base
 * or head it doesn't know, say) or in an answer that names neither. For a
 * caller to whom "can't say" is no "not", which would fail open. A wait or a
 * failure GitHub may recover from is thrown.
 */
export async function descent(api: GithubApi, repoId: number | string, base: string, head: string): Promise<"descends" | "not" | "unknown"> {
  let found: { status?: unknown } | null;
  try {
    found = (await api.get(`${route(repoId)}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`)) as { status?: unknown } | null;
  } catch (error) {
    if (lasting(error)) return "unknown";
    throw error;
  }
  if (found?.status === "ahead" || found?.status === "identical") return "descends";
  return found?.status === "behind" || found?.status === "diverged" ? "not" : "unknown";
}

/** The most files a compare lists: one listing this long may be GitHub's cap, with more left out. */
const COMPARE_FILES = 300;

/**
 * What GitHub's compare says happened between `base` and `head`: the files it
 * names renamed, each `[from, to]`, and every path it lists at all, either
 * side of a rename included. Usable only when `head` is `base` or descends
 * from it, and the files number fewer than 300; otherwise, or when GitHub
 * can't compare them for good, a base it no longer knows among them, nothing
 * it says is taken, and no rename is guessed.
 */
export async function compareCommits(api: GithubApi, repoId: number | string, base: string, head: string): Promise<{ usable: boolean; renames: [string, string][]; paths: string[] }> {
  const none = { usable: false, renames: [] as [string, string][], paths: [] as string[] };
  let found: { status?: unknown; files?: unknown } | null;
  try {
    found = await api.get(`${route(repoId)}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`);
  } catch (error) {
    if (lasting(error)) return none;
    throw error;
  }
  const files = found?.files;
  if ((found?.status !== "ahead" && found?.status !== "identical") || !Array.isArray(files) || files.length >= COMPARE_FILES) return none;
  const renames: [string, string][] = [];
  const paths = new Set<string>();
  for (const f of files as { filename?: unknown; status?: unknown; previous_filename?: unknown }[]) {
    if (typeof f?.filename === "string") paths.add(f.filename);
    if (typeof f?.previous_filename === "string") paths.add(f.previous_filename);
    if (f?.status === "renamed" && typeof f.filename === "string" && typeof f.previous_filename === "string") renames.push([f.previous_filename, f.filename]);
  }
  return { usable: true, renames, paths: [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)) };
}
