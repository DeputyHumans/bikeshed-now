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
 */

import { GithubError, type GithubApi } from "./client";
import { branchPath } from "./connect";

/** Why a pass can't go on with the branch: a write GitHub refused for good, or a branch it can't show whole. */
export type PauseReason = "write-refused" | "tree-too-large" | "branch-gone" | "read-refused";

/** The pauses reading the branch makes: each ends on the next pass that reads the branch whole. */
export const READ_PAUSES: readonly string[] = ["tree-too-large", "branch-gone", "read-refused"];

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
}

/** A mapping's part of the branch: what lies beneath its path, by full repository path, and whether its path is a directory. */
export interface TreeView {
  entries: Map<string, TreeEntry>;
  folder: boolean;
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
  for (const e of listed.tree as { path?: unknown; type?: unknown; sha?: unknown; mode?: unknown }[]) {
    if (e && typeof e.path === "string" && typeof e.sha === "string" && typeof e.type === "string") out.push({ path: e.path, sha: e.sha, mode: String(e.mode ?? ""), type: e.type });
  }
  return out;
}

const standing = (e: Listed): TreeEntry | null => (e.type === "blob" || e.type === "commit" ? { sha: e.sha, mode: e.mode, type: e.type } : null);

/**
 * Each mapping's part of the branch whose head tree is `rootTree`, by its
 * path (`""` for the root, which reads the root tree whole). Each path is
 * walked one segment at a time, and the directory it names read whole.
 * A segment that isn't there leaves the mapping no folder and nothing in it;
 * one that is a blob or a submodule ends the walk, and is its only entry.
 * A tree too large to read whole, or that GitHub refuses, throws `Paused`.
 */
export async function readMappingTrees(api: GithubApi, repoId: number | string, rootTree: string, paths: string[]): Promise<Map<string, TreeView>> {
  const read = new Map<string, Promise<Listed[]>>();
  const list = (sha: string, recursive: boolean): Promise<Listed[]> => {
    const key = `${sha}${recursive ? "?recursive=1" : ""}`;
    let got = read.get(key);
    if (!got) read.set(key, (got = listTree(api, repoId, sha, recursive)));
    return got;
  };
  const out = new Map<string, TreeView>();
  for (const path of paths) {
    if (out.has(path)) continue;
    out.set(path, await viewOf(path, rootTree, list));
  }
  return out;
}

async function viewOf(path: string, rootTree: string, list: (sha: string, recursive: boolean) => Promise<Listed[]>): Promise<TreeView> {
  const segments = path === "" ? [] : path.split("/");
  let sha = rootTree;
  for (let i = 0; i < segments.length; i++) {
    const found = (await list(sha, false)).find((e) => e.path === segments[i]);
    if (!found) return { entries: new Map(), folder: false };
    if (found.type !== "tree") {
      const entry = standing(found);
      return { entries: new Map(entry ? [[segments.slice(0, i + 1).join("/"), entry]] : []), folder: false };
    }
    sha = found.sha;
  }
  const entries = new Map<string, TreeEntry>();
  for (const e of await list(sha, true)) {
    const entry = standing(e);
    if (entry) entries.set(path === "" ? e.path : `${path}/${e.path}`, entry);
  }
  return { entries, folder: true };
}

/** The most files a compare lists: one listing this long may be GitHub's cap, with more left out. */
const COMPARE_FILES = 300;

/**
 * What GitHub's compare says happened between `base` and `head`: the files it
 * names renamed, each `[from, to]`. Usable only when `head` is `base` or
 * descends from it, and the files number fewer than 300; otherwise, or when
 * GitHub can't compare them for good, a base it no longer knows among them,
 * nothing it says is taken, and no rename is guessed.
 */
export async function compareCommits(api: GithubApi, repoId: number | string, base: string, head: string): Promise<{ usable: boolean; renames: [string, string][] }> {
  const none = { usable: false, renames: [] as [string, string][] };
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
  for (const f of files as { filename?: unknown; status?: unknown; previous_filename?: unknown }[]) {
    if (f?.status === "renamed" && typeof f.filename === "string" && typeof f.previous_filename === "string") renames.push([f.previous_filename, f.filename]);
  }
  return { usable: true, renames };
}
