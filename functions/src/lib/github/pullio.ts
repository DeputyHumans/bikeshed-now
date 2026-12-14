// SPDX-License-Identifier: Apache-2.0
// The few GitHub calls a conflict's pull request needs, as thin wrappers over the client (SPEC §27).

import { GithubError, type GithubApi } from "./client";
import { branchPath } from "./connect";

/** What the branches of Bikeshed's own pull requests start with. */
export const PULL_BRANCH_PREFIX = "bikeshed/";

/** A pull request as the sync reads one: only what it decides on. `closedAt`: when GitHub closed it, in ms, or null while open or unsaid. */
export type Pull = { number: number; state: "open" | "closed"; merged: boolean; headRef: string; headSha: string; baseRef: string; url: string; closedAt: number | null };

const route = (repoId: number | string) => `/repositories/${repoId}`;

/** A pull request as GitHub answers it. One with no number to act on, or a state GitHub never gives, is an answer to retry, never to act on. */
export function toPull(raw: any): Pull {
  const number = raw?.number;
  if (typeof number !== "number" || !Number.isSafeInteger(number) || number <= 0) throw new GithubError("GitHub named no pull request", 0, false);
  if (raw?.state !== "open" && raw?.state !== "closed") throw new GithubError("GitHub gave a pull request no state", 0, false);
  return {
    number,
    state: raw.state,
    merged: raw?.merged === true || (typeof raw?.merged_at === "string" && raw.merged_at !== ""),
    headRef: String(raw?.head?.ref ?? ""),
    headSha: String(raw?.head?.sha ?? ""),
    baseRef: String(raw?.base?.ref ?? ""),
    url: String(raw?.html_url ?? ""),
    closedAt: whenOf(raw?.closed_at),
  };
}

/** A time GitHub gives as ISO 8601, in ms; null for anything else. */
export function whenOf(v: unknown): number | null {
  const ms = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(ms) ? ms : null;
}

const refused = (e: unknown, ...statuses: number[]): boolean => e instanceof GithubError && statuses.includes(e.status);

/** A commit, its tree and its parents, or none when GitHub has no such commit. */
export async function readCommit(api: GithubApi, repoId: number | string, sha: string): Promise<{ sha: string; tree: string; parents: string[] } | null> {
  let raw: { sha?: unknown; tree?: { sha?: unknown }; parents?: unknown } | null;
  try {
    raw = await api.get(`${route(repoId)}/git/commits/${encodeURIComponent(sha)}`);
  } catch (e) {
    if (refused(e, 404, 422)) return null;
    throw e;
  }
  const tree = raw?.tree?.sha;
  if (typeof tree !== "string" || tree === "") throw new GithubError("GitHub named no tree for the commit", 0, false);
  const parents = (Array.isArray(raw?.parents) ? raw.parents : []).map((x: { sha?: unknown } | null) => x?.sha).filter((x): x is string => typeof x === "string" && x !== "");
  return { sha, tree, parents };
}

/** Make the branch at a commit. A name already taken is `exists`; GitHub's other refusals, a commit it does not hold among them, are the caller's. */
export async function createBranch(api: GithubApi, repoId: number | string, branch: string, sha: string): Promise<"made" | "exists"> {
  try {
    await api.post(`${route(repoId)}/git/refs`, { ref: `refs/heads/${branch}`, sha });
    return "made";
  } catch (e) {
    if (e instanceof GithubError && e.status === 422 && /already exists/i.test(e.message)) return "exists";
    throw e;
  }
}

/** Delete the branch. One already gone, which GitHub answers 422 or 404, is `gone`. */
export async function deleteBranch(api: GithubApi, repoId: number | string, branch: string): Promise<"deleted" | "gone"> {
  try {
    await api.del(`${route(repoId)}/git/refs/heads/${branchPath(branch)}`);
    return "deleted";
  } catch (e) {
    if (refused(e, 404, 422)) return "gone";
    throw e;
  }
}

/** The open pull request whose head is the branch, owned by `owner`, or none. */
export async function findOpenPull(api: GithubApi, repoId: number | string, owner: string, branch: string): Promise<Pull | null> {
  const { items } = await api.paged(`${route(repoId)}/pulls?state=open&head=${encodeURIComponent(`${owner}:${branch}`)}&per_page=100`);
  const found = items.map(toPull).find((p) => p.headRef === branch);
  return found ?? null;
}

/** Every open pull request into the base branch, as many as ten pages hold. */
export async function listOpenPulls(api: GithubApi, repoId: number | string, base: string): Promise<Pull[]> {
  const { items } = await api.paged(`${route(repoId)}/pulls?state=open&base=${encodeURIComponent(base)}&per_page=100`);
  return items.map(toPull);
}

/** One pull request, open or not; none when GitHub has no such number. */
export async function getPull(api: GithubApi, repoId: number | string, n: number): Promise<Pull | null> {
  try {
    return toPull(await api.get(`${route(repoId)}/pulls/${n}`));
  } catch (e) {
    if (refused(e, 404)) return null;
    throw e;
  }
}

/**
 * One pull request of Bikeshed's as seeing it closed reads it (lib/github/closes.ts, lib/github/ingest.ts): `gone` when GitHub has no
 * such number, or refuses for good to show it, since no later read will say more, and a pull request nobody can see closed is closed
 * by nobody (call 6). A failure GitHub may recover from, a wait it asks for included, is thrown; and so is a 401, a credential GitHub
 * no longer takes, which says nothing of the pull request: the next pass's reach of the repository pauses the connection for it.
 */
export async function readPull(api: GithubApi, repoId: number | string, n: number): Promise<Pull | "gone"> {
  try {
    return (await getPull(api, repoId, n)) ?? "gone";
  } catch (e) {
    if (e instanceof GithubError && e.permanent && e.status !== 401) return "gone";
    throw e;
  }
}

/**
 * The files a pull request's own changes touch, as GitHub lists them: its head against where it left its base, each path with how it
 * changed (`added`, `modified`, `removed`, `renamed`…). `incomplete` when the list ran past what ten pages hold. None when GitHub has no
 * such pull request, or refuses to list it for good.
 */
export async function pullFiles(api: GithubApi, repoId: number | string, n: number): Promise<{ files: { path: string; status: string }[]; incomplete: boolean } | null> {
  try {
    const { items, incomplete } = await api.paged(`${route(repoId)}/pulls/${n}/files?per_page=100`);
    const files = items.flatMap((f: { filename?: unknown; status?: unknown } | null) => (typeof f?.filename === "string" && f.filename !== "" ? [{ path: f.filename, status: String(f.status ?? "") }] : []));
    return { files, incomplete };
  } catch (e) {
    if (refused(e, 404, 422)) return null;
    throw e;
  }
}

/** Open a pull request. GitHub's refusal, such as one already open for the head, is thrown. */
export async function openPull(api: GithubApi, repoId: number | string, req: { title: string; head: string; base: string; body: string }): Promise<Pull> {
  return toPull(await api.post(`${route(repoId)}/pulls`, { title: req.title, head: req.head, base: req.base, body: req.body }));
}

/** Close it unmerged. One already gone is nothing to do. */
export async function closePull(api: GithubApi, repoId: number | string, n: number): Promise<void> {
  try {
    await api.patch(`${route(repoId)}/pulls/${n}`, { state: "closed" });
  } catch (e) {
    if (!refused(e, 404)) throw e;
  }
}

/** A call that adds to a pull request and may be refused for good without anything else being wrong: `false` then, and a transient failure still thrown. */
async function attempt(call: () => Promise<unknown>): Promise<boolean> {
  try {
    await call();
    return true;
  } catch (e) {
    if (e instanceof GithubError && e.permanent) return false;
    throw e;
  }
}

export const addLabel = (api: GithubApi, repoId: number | string, n: number, label: string): Promise<boolean> =>
  attempt(() => api.post(`${route(repoId)}/issues/${n}/labels`, { labels: [label] }));

export const requestReview = (api: GithubApi, repoId: number | string, n: number, login: string): Promise<boolean> =>
  attempt(() => api.post(`${route(repoId)}/pulls/${n}/requested_reviewers`, { reviewers: [login] }));

export const commentOn = (api: GithubApi, repoId: number | string, n: number, body: string): Promise<boolean> =>
  attempt(() => api.post(`${route(repoId)}/issues/${n}/comments`, { body }));

/** Say a pull request's body again. */
export const setPullBody = (api: GithubApi, repoId: number | string, n: number, body: string): Promise<boolean> =>
  attempt(() => api.patch(`${route(repoId)}/pulls/${n}`, { body }));
