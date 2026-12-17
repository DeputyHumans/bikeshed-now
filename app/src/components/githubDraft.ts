// SPDX-License-Identifier: Apache-2.0
// What has been chosen in the connect window, kept while the person is on GitHub, and the choices it makes for them (SPEC §27).

import type { GitHubRepo, RepoFolders } from "../github";
import type { FolderMeta, SyncMarker } from "../types";

/** One row of Choose: a folder of the person's, and its path in the repository. */
export interface DraftRow {
  folderId: string;
  path: string;
  /** The path is this window's suggestion, not yet the person's choice, so it follows the repository and the branch. */
  auto?: true;
  /** This window chose the whole repository for the one just made, in place of this path; another repository gets that back. */
  instead?: string;
  /** Tells a row added here from the others, so that taking one out never hands its half-made choices to the next. */
  id?: number;
}

/** What has been chosen so far, kept across a trip to GitHub and a detour to Share. */
export interface Draft {
  repoId: number | null;
  branch: string;
  /** The branch to start `branch` from, when connecting is to make it. */
  from?: string;
  rows: DraftRow[];
  /** A repository being made on GitHub's page; `looked` once the list was asked for it. */
  making?: { owner: string; name: string; looked?: true };
}

const KEY = "bikeshed.githubDraft";
/** As long as the server keeps a flow. */
const LIVES_MS = 30 * 60 * 1000;

/**
 * In this browser's storage, not this tab's: GitHub's pages open in a tab of
 * their own, and when GitHub sends the person back it is there that the flow
 * goes on. One at a time, for one account and folder, for half an hour.
 */
export function saveDraft(account: string, folderId: string, draft: Draft, now: number = Date.now()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ account, folderId, draft, at: now }));
  } catch {
    /* storage refused: the choices are made again after GitHub */
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing was stored, then */
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The draft this account left for this folder, or null: anything else in storage, of another shape or past its time, is none. */
export function readDraft(account: string, folderId: string, now: number = Date.now()): Draft | null {
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
  if (!isObject(saved) || saved.account !== account || saved.folderId !== folderId || typeof saved.at !== "number" || now - saved.at > LIVES_MS) return null;
  const d = saved.draft;
  if (!isObject(d) || !(d.repoId === null || typeof d.repoId === "number") || typeof d.branch !== "string" || !Array.isArray(d.rows) || d.rows.length === 0) return null;
  if (!d.rows.every((r) => isObject(r) && typeof r.folderId === "string" && typeof r.path === "string")) return null;
  if (d.from !== undefined && typeof d.from !== "string") return null;
  if (d.making !== undefined && !(isObject(d.making) && typeof d.making.owner === "string" && typeof d.making.name === "string")) return null;
  return d as unknown as Draft;
}

/** A flow the welcome page hands to the folder it made or chose, for the connect window there to carry on from Who can read it. */
export interface HandOff {
  folderId: string;
  state: string;
  draft: Draft;
}

let handed: HandOff | null = null;

/**
 * Hand a flow over, or with null take it back. In this tab's memory only: a
 * reload, another tab or a visit after the window opened finds nothing, so
 * the window never opens again by surprise.
 */
export function handOff(next: HandOff | null): void {
  handed = next;
}

/** The flow handed to this folder, left in place until `handOff(null)`, since React may run a state initialiser twice. */
export function handedTo(folderId: string): HandOff | null {
  return handed !== null && handed.folderId === folderId ? handed : null;
}

/** A name GitHub takes for a repository, from whatever was typed: what it doesn't take is a hyphen, as GitHub itself makes it. */
export const repositoryName = (text: string) => text.trim().replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 100);

/** The name to suggest for a folder's new repository: the folder's own, as its address spells it. */
export function suggestedRepository(folder: Pick<FolderMeta, "name" | "slug">): string {
  return repositoryName(folder.slug || folder.name).toLowerCase().replace(/^[-.]+|[-.]+$/g, "") || "bikeshed-docs";
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The repository a person has just made, once the App can see it; with no owner known, the only one of that name. */
export function madeRepository(repos: readonly GitHubRepo[], { owner, name: typed }: { owner: string; name: string }): GitHubRepo | null {
  // As GitHub's page was given it, not as it was typed.
  const name = repositoryName(typed);
  const found = repos.filter((r) => {
    const at = r.fullName.indexOf("/");
    return same(r.fullName.slice(at + 1), name) && (owner === "" || same(r.fullName.slice(0, at), owner));
  });
  return found.length === 1 ? found[0] : null;
}

/**
 * The draft against what GitHub says the person can push to now: a
 * repository made meanwhile is chosen, one no longer there is not, and with
 * none chosen it starts from the root's own when adding to it, or from the
 * only one there is.
 */
export function withRepoDefaults(draft: Draft, repos: GitHubRepo[], adding: SyncMarker | null): Draft {
  if (draft.making) {
    const made = madeRepository(repos, draft.making);
    if (!made) return { ...draft, making: { ...draft.making, looked: true } };
    const chosen = chooseRepository({ ...draft, making: undefined }, made);
    return { ...chosen, rows: chosen.rows.map((r, i) => (i === 0 ? { ...r, path: "", auto: undefined, instead: r.path } : r)) };
  }
  if (draft.repoId !== null && repos.some((r) => r.id === draft.repoId)) return draft;
  const root = adding ? repos.find((r) => r.fullName === adding.repo) : undefined;
  const pick = root ?? (repos.length === 1 ? repos[0] : undefined);
  if (!pick) return { ...draft, repoId: null };
  return chooseRepository(draft, pick, root ? adding : null);
}

/** Another repository: its default branch, or the one the root is on already, and nothing carried over of the last one's. */
export function chooseRepository(draft: Draft, repo: GitHubRepo | null, adding: SyncMarker | null = null): Draft {
  if (!repo) return { ...draft, repoId: null };
  const rows = draft.rows.map((r) => (r.instead === undefined ? r : { ...r, path: r.instead, auto: true as const, instead: undefined }));
  return { ...draft, rows, repoId: repo.id, branch: adding && adding.repo === repo.fullName && adding.branch ? adding.branch : repo.defaultBranch, from: undefined };
}

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");

/**
 * Where a folder would go: the repository's folder of its name, the nearest
 * the top when just one is nearest; none of that name, a new one at the top.
 * An empty repository holds nothing else, so the first folder takes it whole.
 */
export function suggestedPath(folder: Pick<FolderMeta, "name" | "slug"> | undefined, repo: RepoFolders | null, empty: boolean): string {
  if (empty || !folder) return "";
  const names = new Set([plain(folder.name), plain(folder.slug ?? "")].filter((n) => n !== ""));
  const depth = (path: string) => path.split("/").length;
  const hits = (repo?.folders ?? []).filter((path) => names.has(plain(path.slice(path.lastIndexOf("/") + 1))));
  const nearest = Math.min(...hits.map(depth));
  const top = hits.filter((path) => depth(path) === nearest);
  return top.length === 1 ? top[0] : (folder.slug ?? "");
}
