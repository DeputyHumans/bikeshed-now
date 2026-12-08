// SPDX-License-Identifier: Apache-2.0
// Connecting folders to GitHub: the link a flow starts, the way back from GitHub, the repositories the person proved they can push to, the mappings, and what connecting them would bring in (SPEC §27).

/**
 * A flow is one `githubLinks/{state}` record, `{ uid, folderId, createdAt,
 * expireAt, claimedAt?, verified? }`, which lives thirty minutes. It is
 * started by the folder's owner, and GitHub sends the browser back through
 * `/github/callback`, which writes nothing and hands the code to the folder's
 * page. The page then asks `finish`, with its ID token, and only the account
 * that started the flow can finish it: an attacker who sends someone GitHub's
 * link with the attacker's `state` gets a refusal, never that person's code
 * exchanged. The link is claimed in a transaction before the one exchange, so
 * a reload, Back or two tabs exchange a code at most once. GitHub's token for
 * the person is used to list what they can push to, then dropped.
 *
 * TTL deletion is lazy, so an expired link is refused here, not left to it.
 *
 * `connect` spends the link on folders the person owns, each paired with a
 * path on one branch of one repository they proved they can push to. GitHub is
 * read first, the branch and then its whole tree and its .bikeshedignore,
 * each once; then one transaction decides on what it reads and writes
 * everything, or nothing. `preview` takes
 * the same body, reads as `connect` does, and writes nothing.
 */

import { randomBytes } from "node:crypto";
import * as admin from "firebase-admin";
import type { DocumentData, DocumentSnapshot, Firestore, Query } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { bucketName, githubAppSlug, githubClientId } from "../../config";
import { canManageFolder, canReadFolder, isExpired, isPurged, isTrashed, isUnpublished, openedReach, visibilityOf as docVisibility, type DocAclData, type FolderAclData } from "../acl";
import { asDocId, docRef } from "../address";
import { isLeftOut } from "../bundle";
import { kindOf, type Kind } from "../folders";
import { safeSegment } from "../http";
import { folderName, foldersBeneath, load, ManagementError, mappingRootBeneath, refuseNameProblems, refuseTrashed, type ManagementContext } from "../management";
import { platformRootAmong, platformRootOf, spaceRootId } from "../platform";
import { versionFiles, type ListingBucket, type VersionFile } from "../storage";
import { planArrivals, type ArrivalInput } from "./arrivals";
import { classify, type Classified, type Unit, type UnitKind } from "./classify";
import { exchangeCode, GithubError, installationApi, installationToken, userApi, webBase } from "./client";
import { gitBlobSha } from "./gitsha";
import { connectionId, pathId } from "./ids";
import { IGNORE_FILE, IGNORE_MAX_BYTES, ignoring, parseIgnore } from "./ignore";
import { IMPORTED_MODES, type InboundEntry } from "./inbound";
import { kick } from "./kicks";
import { directoryOf, layoutOf } from "./layout";
import { isMappingRoot, isOtherRoot, markerOf } from "./marker";
import { folderNameProblems, nameKey, type NameProblem } from "./names";
import { formatOf, MAX_FILE_BYTES, seededNames } from "./send";
import { eligibility, shownDirectories } from "./shown";

/** How long a flow has, from start to connect. */
export const LINK_TTL_MS = 30 * 60 * 1000;
/** 32 random bytes in base64url: what a `state` always is, checked before it names a record. */
const STATE = /^[A-Za-z0-9_-]{43}$/;
/** GitHub's codes are 20 characters; anything this long is not one. */
const MAX_CODE = 512;

export interface VerifiedRepo {
  id: number;
  fullName: string;
  private: boolean;
  visibility: "public" | "private" | "internal";
  defaultBranch: string;
  installationId: number;
}
export interface Verified {
  githubUserId: number;
  login: string;
  repos: VerifiedRepo[];
  /** GitHub had more than the ten pages read of an installation's repositories, or of the installations: the list is not all there. */
  incomplete?: true;
}

const links = (db: Firestore) => db.collection("githubLinks");
/** Anything a flow cannot go on with: someone else's, expired, spent or never there. */
const gone = () => new ManagementError(404, "no connection in progress here");
const BUILT_IN = "A built-in folder can't be connected to GitHub.";

/**
 * What a failure says in the log: the word GitHub refused a code with, which
 * tells a wrong client secret from a spent code; otherwise GitHub's status,
 * or the error's name. Never a message, which could carry what was sent.
 */
function cause(error: unknown): string {
  if (error instanceof GithubError && error.refused !== undefined) return `GitHub refused the code: ${error.refused}`;
  return error instanceof GithubError ? `GitHub answered ${error.status}${error.permanent ? "" : " (transient)"}` : (error as Error)?.name ?? "error";
}

/** Neither in the Trash nor built in: what a folder must be to start a flow, and to be connected. */
async function refuseUnconnectable(db: Firestore, id: string, data: DocumentData): Promise<void> {
  refuseTrashed("folder", data);
  if ((await platformRootOf(db, id, { trashedToo: true })) !== null) throw new ManagementError(409, BUILT_IN);
}

const isState = (v: unknown): v is string => typeof v === "string" && STATE.test(v);
/** A query parameter given once, as a string; repeated or absent is null. */
const once = (v: unknown): string | null => (typeof v === "string" ? v : null);

/** Unexpired by its own `expireAt`, whatever TTL has or has not deleted. */
function live(link: DocumentData | undefined, nowMs: number): boolean {
  const expireAt = link?.expireAt as { toMillis?: () => number } | undefined;
  return typeof expireAt?.toMillis === "function" && expireAt.toMillis() > nowMs;
}

/** This caller's flow, while it lasts. */
function mine(link: DocumentData | undefined, uid: string, nowMs: number): link is DocumentData {
  return !!link && typeof link.uid === "string" && link.uid === uid && live(link, nowMs);
}

/**
 * `start`: a new flow for a folder the caller owns, neither in the Trash nor
 * built in. The folder is only where the person comes back to; whether each
 * folder may be mapped is decided at connect, so a mapping root its owner
 * holds may start one, which is how a mapping is added. `install` opens the
 * App's install page instead of the sign-in, for a repository it cannot see
 * yet. Neither sends a `redirect_uri`: GitHub uses the App's registered
 * callback, so no address here is derived from a request's Host.
 */
export async function startConnect(ctx: ManagementContext, folderId: unknown, install: boolean): Promise<{ url: string }> {
  const { id, data } = await load(ctx, "folder", typeof folderId === "string" ? folderId : "", true);
  await refuseUnconnectable(ctx.db, id, data);
  const state = randomBytes(32).toString("base64url");
  const nowMs = Date.now();
  await links(ctx.db).doc(state).create({
    uid: ctx.caller.uid,
    folderId: id,
    createdAt: Timestamp.fromMillis(nowMs),
    expireAt: Timestamp.fromMillis(nowMs + LINK_TTL_MS),
  });
  const url = install
    ? `${webBase()}/apps/${encodeURIComponent(githubAppSlug())}/installations/new?${new URLSearchParams({ state })}`
    : `${webBase()}/login/oauth/authorize?${new URLSearchParams({ client_id: githubClientId(), state })}`;
  return { url };
}

/**
 * Where `GET /github/callback` sends the browser, always a relative address:
 * home for a state that names no live flow; the folder with `github=failed`
 * when GitHub says the person cancelled, or gives no code; otherwise the
 * folder with the state and the code, for its page to finish with. Both go in
 * the fragment, never the query: a browser sends no fragment to any server,
 * so the code stays out of the folder page's request, `docShell`'s log and
 * any cached address. Only this callback's own request carries it, as GitHub
 * sent it. One read, no write, no exchange. The `installation_id` and
 * `setup_action` an install adds are ignored: what the person can use comes
 * only from GitHub's own lists.
 */
export async function returnAddress(db: Firestore, query: Record<string, unknown>, nowMs = Date.now()): Promise<string> {
  const state = once(query.state);
  if (!isState(state)) return "/";
  const link = (await links(db).doc(state).get()).data();
  if (!live(link, nowMs) || typeof link?.folderId !== "string" || link.folderId === "") return "/";
  const folder = `/folder/${encodeURIComponent(link.folderId)}`;
  const code = once(query.code);
  if (query.error !== undefined || !code || code.length > MAX_CODE) return `${folder}#github=failed`;
  return `${folder}#github=${encodeURIComponent(state)}&code=${encodeURIComponent(code)}`;
}

export function visibilityOf(repo: { visibility?: unknown; private?: unknown }): VerifiedRepo["visibility"] {
  const v = repo.visibility;
  if (v === "public" || v === "private" || v === "internal") return v;
  // An answer without the field says only whether it is private; read anything else as public, the stricter case.
  return repo.private === true ? "private" : "public";
}

const malformed = () => new GithubError("GitHub's answer was not what was asked for", 0, true);

/**
 * Who the token is, and every repository of every installation they can use
 * that they can push to. Each list is read 100 at a time, GitHub's most, so
 * the client's ten pages reach 1,000; past that, `incomplete` says so, since a
 * repository not listed can't be connected and installing the App again
 * would not list it.
 */
async function pushable(token: string): Promise<Verified> {
  const api = userApi(token);
  const user = await api.get("/user");
  if (!Number.isSafeInteger(user?.id) || typeof user?.login !== "string" || user.login === "") throw malformed();
  const repos: VerifiedRepo[] = [];
  const seen = new Set<number>();
  const installations = await api.paged("/user/installations?per_page=100", "installations");
  let incomplete = installations.incomplete;
  for (const installation of installations.items) {
    const installationId = installation?.id;
    // A number, or it never becomes part of a path.
    if (!Number.isSafeInteger(installationId) || installationId <= 0) continue;
    const listed = await api.paged(`/user/installations/${installationId}/repositories?per_page=100`, "repositories");
    incomplete ||= listed.incomplete;
    for (const repo of listed.items) {
      if (repo?.permissions?.push !== true) continue;
      if (!Number.isSafeInteger(repo.id) || typeof repo.full_name !== "string" || seen.has(repo.id)) continue;
      seen.add(repo.id);
      repos.push({
        id: repo.id,
        fullName: repo.full_name,
        private: repo.private === true,
        visibility: visibilityOf(repo),
        defaultBranch: typeof repo.default_branch === "string" ? repo.default_branch : "",
        installationId,
      });
    }
  }
  return { githubUserId: user.id, login: user.login, repos, ...(incomplete ? { incomplete: true as const } : {}) };
}

/** What `finish` and `verified` answer: who the person is on GitHub, what they can push to, and whether that list is all there. */
export function shown(verified: Verified): { login: string; repos: VerifiedRepo[]; incomplete?: true } {
  return { login: verified.login, repos: verified.repos, ...(verified.incomplete === true ? { incomplete: true as const } : {}) };
}

/**
 * `finish`: exchange the code once, for the account that started the flow.
 *
 * The link must be this caller's, unexpired and unclaimed, read in the
 * transaction that claims it; anything else is 404 and exchanges nothing.
 * Only after the claim is the code exchanged, and a failure after it leaves
 * the link claimed: the person starts again, as GitHub's code was single-use
 * anyway. The answer to a failure names no token and no code, and neither is
 * ever logged.
 */
export async function finishCallback(ctx: ManagementContext, state: unknown, code: unknown): Promise<{ login: string; repos: VerifiedRepo[]; incomplete?: true }> {
  if (!isState(state)) throw gone();
  if (typeof code !== "string" || code === "" || code.length > MAX_CODE) throw new ManagementError(400, "code is required");
  const ref = links(ctx.db).doc(state);
  await ctx.db.runTransaction(async (tx) => {
    const link = (await tx.get(ref)).data();
    if (!mine(link, ctx.caller.uid, Date.now()) || link.claimedAt != null) throw gone();
    tx.update(ref, { claimedAt: FieldValue.serverTimestamp() });
  });
  let verified: Verified;
  try {
    verified = await pushable(await exchangeCode(code));
  } catch (error) {
    console.warn(`[github] finish failed: ${cause(error)}`);
    throw new ManagementError(502, "GitHub didn't confirm your account. Start again from the folder.");
  }
  await ref.update({ verified });
  return shown(verified);
}

/** The `verified` a link holds for this caller while it lasts, or null. For a record already read, as a transaction reads it. */
export function verifiedOf(link: DocumentData | undefined, uid: string, nowMs = Date.now()): Verified | null {
  if (!mine(link, uid, nowMs)) return null;
  const v = link.verified as Verified | undefined;
  return v && typeof v.login === "string" && Array.isArray(v.repos) ? v : null;
}

/** `verified`: what `finish` proved, for the account that started the flow, while it lasts, so a reloaded dialog carries on. */
export async function verifiedFor(db: Firestore, uid: string, state: unknown, nowMs = Date.now()): Promise<Verified | null> {
  if (!isState(state)) return null;
  return verifiedOf((await links(db).doc(state).get()).data(), uid, nowMs);
}

// --- Connecting the folders -------------------------------------------------

/** At most this many folders in one connect: one transaction writes three records for each. */
const MAX_MAPPINGS = 20;
const MAX_PATH = 1024;
/** Git refuses a control character in a branch name, and the record ids depend on that (ids.ts). */
const CONTROL = /[\u0000-\u001f\u007f]/;
const NOT_PUSHABLE = "That repository isn't one you can push to with Bikeshed's GitHub App. If you've just installed the App on it, start again from the folder.";
const GITHUB_DIR = "Bikeshed can't sync .github: it holds the repository's settings for GitHub.";
/** Sync never writes a path with a part that starts with a dot (SPEC §27 "Where its files go"), so a mapping can't be one. */
const dotDir = (segment: string) => `Bikeshed can't sync a folder whose name starts with a dot, such as ${segment}: sync never writes one.`;

export interface Connected {
  repo: string;
  branch: string;
  mappings: { folderId: string; path: string; state: "marking" }[];
}

interface Asked {
  state: unknown;
  repoId: number;
  branch: string;
  mappings: { folderId: string; path: string }[];
}

/** The request's shape, before anything is read: what is wrong with it is a 400. */
function asked(body: Record<string, unknown>): Asked {
  const { repoId, branch, mappings } = body;
  if (typeof repoId !== "number" || !Number.isSafeInteger(repoId) || repoId <= 0) throw new ManagementError(400, "repoId is required");
  if (typeof branch !== "string" || branch === "" || branch.length > 255 || CONTROL.test(branch)) throw new ManagementError(400, "branch is required");
  const shaped = (m: unknown): m is { folderId?: unknown; path: string } =>
    !!m && typeof m === "object" && !Array.isArray(m) && typeof (m as { path?: unknown }).path === "string" && (m as { path: string }).path.length <= MAX_PATH;
  if (!Array.isArray(mappings) || mappings.length === 0 || mappings.length > MAX_MAPPINGS || !mappings.every(shaped)) {
    throw new ManagementError(400, `mappings must list 1 to ${MAX_MAPPINGS} folders, each with a folderId and a path`);
  }
  return {
    state: body.state,
    repoId,
    branch,
    mappings: mappings.map((m) => ({ folderId: typeof m.folderId === "string" ? m.folderId : "", path: m.path })),
  };
}

/**
 * A mapping's repository path, normalised: no leading or trailing `/`, and
 * `""` for the root. Every segment must be a name: none empty, `.` or `..`,
 * and no backslash or control character anywhere. None may start with a dot,
 * since sync never writes such a path; `.github` at the root, GitHub's own,
 * says so in its own words.
 */
function repoPathOf(raw: string): string {
  const path = raw.replace(/^\/+|\/+$/g, "");
  const segments = path === "" ? [] : path.split("/");
  if (/[\\\u0000-\u001f\u007f]/.test(path) || segments.some((s) => s === "" || s === "." || s === "..")) {
    throw new ManagementError(409, `"${raw}" isn't a folder path in a repository: use folder names separated by /, without "." or "..".`);
  }
  if (segments[0]?.toLowerCase() === ".github") throw new ManagementError(409, GITHUB_DIR);
  const dotted = segments.find((s) => s.startsWith("."));
  if (dotted !== undefined) throw new ManagementError(409, dotDir(dotted));
  return path;
}

/** Is repository path `p` at or beneath `root`, by whole segments: the root `""` holds everything, and `docs` holds `docs/a` but not `docs-private`. */
export function within(p: string, root: string): boolean {
  return root === "" || p === root || p.startsWith(`${root}/`);
}
/**
 * A repository path as a clone on macOS or Windows compares it: in Unicode's
 * composed form and lower case, so `Docs` and `docs`, or `Café` spelled with
 * an accent of its own or a combining one, are one folder there.
 */
const pathKey = (path: string): string => nameKey(path);
/** Two repository paths overlap when either holds the other, by their keys. */
function overlaps(a: string, b: string): boolean {
  const [x, y] = [pathKey(a), pathKey(b)];
  return within(x, y) || within(y, x);
}

/** A repository path as a sentence names it, the root by the repository's name. */
const named = (path: string, repo: string, start = false) => (path !== "" ? path : `${start ? "The" : "the"} root of ${repo}`);

/** GitHub could not be asked, or answered nothing usable: logged by cause, answered in plain words. */
function unanswered(error: unknown): ManagementError {
  console.warn(`[github] connect failed: ${cause(error)}`);
  return new ManagementError(502, "GitHub didn't answer. Try again in a moment.");
}

/** `/repos/{owner}/{repo}`, each part encoded, for the repository a link verified. */
function repoRoute(fullName: string): string {
  const at = fullName.indexOf("/");
  if (at <= 0 || at === fullName.length - 1) throw unanswered(malformed());
  return `/repos/${encodeURIComponent(fullName.slice(0, at))}/${encodeURIComponent(fullName.slice(at + 1))}`;
}

/**
 * The tree a branch holds, read as the App. The installation's token is asked
 * for first, so the App no longer reaching the repository is told apart from
 * a branch that is not there: through `installationApi` both are a 404. A 401
 * there is GitHub refusing the App's own JWT, a private key or App id set
 * wrong, which is the deployment's to fix, not the person's.
 */
async function branchTree(repo: VerifiedRepo, branch: string): Promise<string> {
  const route = repoRoute(repo.fullName);
  try {
    await installationToken(repo.installationId, repo.id);
  } catch (error) {
    if (error instanceof GithubError && error.permanent && error.status !== 401) {
      throw new ManagementError(409, `Bikeshed's GitHub App can't reach ${repo.fullName} any more. Start again from the folder.`);
    }
    throw unanswered(error);
  }
  let found: { commit?: { commit?: { tree?: { sha?: unknown } } } } | null;
  try {
    found = await installationApi(repo.installationId, repo.id).get(`${route}/branches/${branchPath(branch)}`);
  } catch (error) {
    if (error instanceof GithubError && error.status === 404) throw new ManagementError(409, `There's no branch ${branch} in ${repo.fullName}.`);
    throw unanswered(error);
  }
  const sha = found?.commit?.commit?.tree?.sha;
  if (typeof sha !== "string" || sha === "") throw unanswered(malformed());
  return sha;
}

/** A branch name as a path, each segment encoded, so a `/` in it stays one. */
export const branchPath = (branch: string): string => branch.split("/").map(encodeURIComponent).join("/");

/**
 * Rule types that can never refuse a fast-forward push of a commit the App
 * makes: it never forces, deletes or creates the branch, a fast-forward keeps
 * history linear, and GitHub signs a commit made through its API as the App,
 * so it is Verified. Any other type, one GitHub adds later included, may.
 */
const HARMLESS_RULES: ReadonlySet<string> = new Set(["non_fast_forward", "deletion", "creation", "required_linear_history", "required_signatures"]);

/**
 * Whether GitHub would hold a push to this branch to rules: `branch` asked
 * before connecting, so Confirm can warn. When rulesets apply to the branch,
 * their rules decide: any of a type that can refuse a fast-forward push says
 * so, and only those. With none, the branch's own `protected` flag does, a
 * classic protection, which no metadata read describes further. Both are
 * metadata reads as the App; a branch that is not there has neither, and
 * connecting says so itself. Nothing is written, and GitHub's words are never
 * read, only the rules' types and whether anything came back.
 */
export async function branchRules(ctx: ManagementContext, body: Record<string, unknown>): Promise<{ rules: boolean }> {
  const { repoId, branch } = body;
  if (typeof repoId !== "number" || !Number.isSafeInteger(repoId) || repoId <= 0) throw new ManagementError(400, "repoId is required");
  if (typeof branch !== "string" || branch === "" || branch.length > 255 || CONTROL.test(branch)) throw new ManagementError(400, "branch is required");
  const verified = await verifiedFor(ctx.db, ctx.caller.uid, body.state);
  if (!verified) throw gone();
  const repo = verified.repos.find((r) => r.id === repoId);
  if (!repo) throw new ManagementError(409, NOT_PUSHABLE);
  const route = repoRoute(repo.fullName);
  try {
    await installationToken(repo.installationId, repo.id);
  } catch (error) {
    if (error instanceof GithubError && error.permanent && error.status !== 401) {
      throw new ManagementError(409, `Bikeshed's GitHub App can't reach ${repo.fullName} any more. Start again from the folder.`);
    }
    throw unanswered(error);
  }
  const api = installationApi(repo.installationId, repo.id);
  const read = async (path: string): Promise<unknown> => {
    try {
      return await api.get(path);
    } catch (error) {
      if (error instanceof GithubError && error.status === 404) return null;
      throw unanswered(error);
    }
  };
  const ruled = await read(`${route}/rules/branches/${branchPath(branch)}`);
  // A ruleset makes the branch read as protected too, so with rules there, their types alone decide.
  if (Array.isArray(ruled) && ruled.length > 0) return { rules: ruled.some((r) => !HARMLESS_RULES.has(String((r as { type?: unknown } | null)?.type))) };
  const found = await read(`${route}/branches/${branchPath(branch)}`);
  return { rules: (found as { protected?: unknown } | null)?.protected === true };
}

/** A branch's whole tree, as connecting reads it: every entry that is not a directory, a blob or a submodule, by its path as the branch spells it. */
type WholeTree = Map<string, InboundEntry & { size?: number }>;

/**
 * The branch's whole tree, read once as the App, whatever the number of
 * paths. A tree GitHub truncates, or whose listing is over the client's cap,
 * is too large, which no retry changes.
 */
async function wholeTree(repo: VerifiedRepo, branch: string, treeSha: string): Promise<WholeTree> {
  const tooBig = () => new ManagementError(409, `${repo.fullName} on ${branch} is too large to connect: GitHub won't list all of its files at once.`);
  let listed: { tree?: unknown; truncated?: unknown } | null;
  try {
    listed = await installationApi(repo.installationId, repo.id).get(`${repoRoute(repo.fullName)}/git/trees/${encodeURIComponent(treeSha)}?recursive=1`);
  } catch (error) {
    if (error instanceof GithubError && error.tooLarge) throw tooBig();
    throw unanswered(error);
  }
  if (!Array.isArray(listed?.tree)) throw unanswered(malformed());
  if (listed.truncated === true) throw tooBig();
  const tree: WholeTree = new Map();
  for (const e of listed.tree as { path?: unknown; type?: unknown; sha?: unknown; mode?: unknown; size?: unknown }[]) {
    if (typeof e?.path !== "string" || (e.type !== "blob" && e.type !== "commit")) continue;
    const size = typeof e.size === "number" && Number.isSafeInteger(e.size) && e.size >= 0 ? { size: e.size } : {};
    tree.set(e.path, { sha: typeof e.sha === "string" ? e.sha : "", mode: String(e.mode ?? ""), type: e.type, ...size });
  }
  return tree;
}

/**
 * The branch as connecting reads it, once whatever the number of paths: its
 * whole tree; each file or submodule in it by its key as a clone on macOS or
 * Windows sees it (`pathKey`), named as the branch spells it, which stands
 * where a folder would and has nothing written beneath it; each directory,
 * and by its key every spelling the branch has of it; and what its
 * .bikeshedignore leaves alone, read as a pass reads it (`ignoredBy`).
 */
interface BranchView {
  tree: WholeTree;
  files: Map<string, string>;
  directories: Set<string>;
  spellings: Map<string, string[]>;
  ignored: (path: string, dir: boolean) => boolean;
}

/** The view of a tree whose ignore file says `ignored`: one walk over its paths. */
function viewOf(tree: WholeTree, ignored: BranchView["ignored"]): BranchView {
  const files = new Map<string, string>();
  const directories = new Set<string>();
  const spellings = new Map<string, string[]>();
  for (const p of tree.keys()) {
    files.set(pathKey(p), p);
    for (let at = p.lastIndexOf("/"); at > 0; at = p.lastIndexOf("/", at - 1)) {
      const dir = p.slice(0, at);
      if (directories.has(dir)) break;
      directories.add(dir);
      const key = pathKey(dir);
      spellings.set(key, [...(spellings.get(key) ?? []), dir]);
    }
  }
  for (const list of spellings.values()) list.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { tree, files, directories, spellings, ignored };
}

/** What connecting a folder to a path would do: what comes in, matches and goes, counted, the pages that won't sync, and connect's refusal in its words, or null. */
interface Judged {
  counts: PreviewCounts;
  /** In path order. */
  notSynced: { path: string; reason: string }[];
  refusal: string | null;
}

/** Whether a path holds pages: anything the preview shows coming in, or not syncing. A folder counts only for the pages in it, and other files not at all. */
const holdsPages = (c: PreviewCounts): boolean => c.markdown + c.markdownBundles + c.html + c.htmlBundles + c.templates + c.designs + c.notSynced > 0;

/** What the first pass after connecting would make of `root` for a folder of `space`: the classification of an empty folder, which knows no folder or record yet. */
const firstPass = (view: BranchView, root: string, space: Kind) =>
  classify({ root, space, entries: view.tree, ignored: view.ignored, known: { folders: new Set(), claimed: new Set() } });

/**
 * Each path must be a folder, or nothing yet: a file or a submodule at the
 * path, or at a folder above it, is no folder. What the path holds is what
 * the first pass after connecting would make of it: the classification a
 * pass makes of it (lib/github/classify.ts), with the ignore file applied as
 * a pass applies it, and of the other files, those a loose page there may
 * show, by the rule a pass keeps (lib/github/shown.ts `eligibility`). What is
 * left alone, ignored or beneath a dot-folder or `node_modules/`, holds no
 * page.
 *
 * Another spelling of the path, `Docs` for `docs`, is another folder on
 * GitHub that a clone on macOS or Windows takes for this one, and a pass
 * reads only this spelling, so its pages would never come in yet share the
 * folder in a clone: one that holds pages refuses connecting for any folder,
 * naming the spelling GitHub has.
 *
 * An empty folder (`folderIsEmpty`) takes what the path holds as it is, the
 * classification of an empty folder, which knows no folder or record yet.
 * Any other is compared with it first (`compared`, call 10): what is the
 * same on both sides is adopted, each side's other items go to the other,
 * and a path that differs refuses, so connecting never starts with a
 * conflict.
 *
 * Connect and the preview both judge a path here, so the preview's counts and
 * connect's refusal never disagree, and the dialog shows a refused row's
 * refusal alone. Everything here is read outside the transaction: something
 * put in the folder or on the branch after it is read is what anything put
 * there a moment after connecting is, which sync takes as it takes any
 * change, a conflict included.
 */
async function judge(db: Firestore, repo: VerifiedRepo, branch: string, view: BranchView, f: { id: string; data: DocumentData; path: string }): Promise<Judged> {
  const space = kindOf(f.data);
  const classified = firstPass(view, f.path, space);
  const directories = shownDirectories(classified, [], (d) => view.directories.has(d));
  const empty: Judged = {
    counts: countsOf(classified, eligibility({ root: f.path, entries: view.tree, ignored: view.ignored, directories })),
    notSynced: classified.notSynced.map((n) => ({ path: n.path, reason: n.reason })),
    refusal: null,
  };
  const refused = (refusal: string): Judged => ({ ...empty, refusal });
  const key = pathKey(f.path);
  const parts = key === "" ? [] : key.split("/");
  for (let i = 1; i <= parts.length; i++) {
    const file = view.files.get(parts.slice(0, i).join("/"));
    if (file !== undefined) return refused(`${file} on ${branch} is a file, not a folder.`);
  }
  const other = (view.spellings.get(key) ?? []).find((s) => s !== f.path && holdsPages(countsOf(firstPass(view, s, space), () => false)));
  if (other !== undefined) {
    return refused(`${named(other, repo.fullName, true)} on ${branch} has pages too, and a Mac or Windows clone sees it as the same folder as ${named(f.path, repo.fullName)}. Rename one of them on GitHub, or connect ${named(other, repo.fullName)} instead.`);
  }
  if (await folderIsEmpty(db, f.id)) return empty;
  const both = await compared(db, repo, branch, view, { ...f, space });
  return typeof both === "string" ? refused(both) : both;
}

/** How many of a query's records are read before all of them are: a folder holding anything that counts usually shows it at once. */
const FIRST_LOOK = 20;

/** Whether any record the query finds is `live`, read a few first, and all of them only when those few are all in the Trash. */
async function holdsLive(query: Query, live: (data: DocumentData) => boolean): Promise<boolean> {
  const first = await query.limit(FIRST_LOOK).get();
  if (first.docs.some((d) => live(d.data()))) return true;
  if (first.size < FIRST_LOOK) return false;
  return (await query.get()).docs.some((d) => live(d.data()));
}

/**
 * A folder with no live subfolder, no live document at home in it, and no
 * live listing in it (a placement, lib/placements.ts): what is in the Trash,
 * or deleted forever, doesn't count. Such a folder has nothing to compare
 * with what a path holds, so `judge` takes the path as it is.
 */
export async function folderIsEmpty(db: Firestore, folderId: string): Promise<boolean> {
  const liveDoc = (d: DocumentData) => !isTrashed(d) && !isPurged(d);
  if (await holdsLive(db.collection("folders").where("parentId", "==", folderId), (d) => !isTrashed(d))) return false;
  if (await holdsLive(db.collection("docs").where("folderId", "==", folderId), liveDoc)) return false;
  return !(await holdsLive(db.collection("docs").where("placedIn", "array-contains", folderId), liveDoc));
}

// --- Connecting when both sides hold pages -----------------------------------------------------------------------------------------

/** The most documents connecting compares with what GitHub has at their paths, and the most of their bytes it reads (call 10). */
export const CONNECT_COMPARE_DOCS = 100;
export const CONNECT_COMPARE_BYTES = 50 * 1024 * 1024;
/** How many files connecting reads from Storage at once, to compare them. */
const READS_AT_ONCE = 8;

const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byId = (a: { id: string }, b: { id: string }) => byString(a.id, b.id);
/** Repository path parts joined with single slashes, as the layout joins them. */
const joinRepo = (...parts: string[]) => parts.flatMap((p) => p.split("/")).filter((p) => p !== "").join("/");
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
const fileNameIn = (data: DocumentData): string | null => (typeof data.fileName === "string" && data.fileName !== "" ? data.fileName : null);
const isLive = (data: DocumentData) => !isTrashed(data) && !isPurged(data) && !isUnpublished(data);

/** A live folder of the tree being connected, with its directory on the branch, its root's the mapping's path. */
interface TreeFolder {
  id: string;
  parentId: string | null;
  name: string;
  dir: string;
}

/** A document laid out as the send lays it out (lib/github/send.ts `layoutFor`), under the name its first pass gives it. */
interface LaidDoc {
  id: string;
  /** Its main path: its file, or its directory. */
  path: string;
  directory: boolean;
  /** Each file it would send, by repository path, where its bytes are and how many there are. */
  files: Map<string, VersionFile>;
}

/**
 * The tree being connected, read as a pass will list it once it is marked
 * (lib/github/tree.ts): every live folder beneath the root, stopping at
 * another mapping's root, each at its directory; and every document listed
 * in one, at home there or filed there by somebody (ADR 0055), whatever
 * state it is in, a document filed in more than one listed in the first.
 * Then each live document's current version, its name as seeding will give
 * it in its folder (lib/github/send.ts `seededNames`), and where its files
 * go (`layoutOf`). Every document in the tree counts, filed ones included,
 * so a refusal errs towards refusing (call 10).
 */
async function treeOf(db: Firestore, root: { id: string; data: DocumentData; path: string }, ignored: BranchView["ignored"]) {
  const children = new Map<string, { id: string; data: DocumentData }[]>();
  for (const d of (await db.collection("folders").where("ancestors", "array-contains", root.id).get()).docs) {
    const parent = d.data().parentId;
    if (typeof parent === "string") (children.get(parent) ?? children.set(parent, []).get(parent)!).push({ id: d.id, data: d.data() });
  }
  const folders: TreeFolder[] = [{ id: root.id, parentId: null, name: String(root.data.name ?? ""), dir: root.path }];
  const seen = new Set([root.id]);
  for (let i = 0; i < folders.length; i++) {
    const at = folders[i];
    for (const c of [...(children.get(at.id) ?? [])].sort(byId)) {
      if (seen.has(c.id) || isTrashed(c.data) || isPurged(c.data) || isOtherRoot(root.id, c.data)) continue;
      seen.add(c.id);
      const name = String(c.data.name ?? "");
      folders.push({ id: c.id, parentId: at.id, name, dir: joinRepo(at.dir, name) });
    }
  }
  const listed = new Map<string, { id: string; data: DocumentData }[]>();
  const ids = folders.map((x) => x.id);
  for (let i = 0; i < ids.length; i += 30) {
    for (const d of (await db.collection("docs").where("folderId", "in", ids.slice(i, i + 30)).get()).docs) {
      const at = String(d.data().folderId);
      (listed.get(at) ?? listed.set(at, []).get(at)!).push({ id: d.id, data: d.data() });
    }
  }
  for (const list of listed.values()) list.sort(byId);
  const atHome = new Set([...listed.values()].flat().map((d) => d.id));
  const filed = new Set<string>();
  for (let i = 0; i < folders.length; i += 10) {
    const chunk = folders.slice(i, i + 10);
    const got = await Promise.all(chunk.map((x) => db.collection("docs").where("placedIn", "array-contains", x.id).get()));
    chunk.forEach((x, j) => {
      const here = got[j].docs.map((d) => ({ id: d.id, data: d.data() })).filter((d) => !atHome.has(d.id) && !filed.has(d.id)).sort(byId);
      for (const d of here) filed.add(d.id);
      if (here.length > 0) (listed.get(x.id) ?? listed.set(x.id, []).get(x.id)!).push(...here);
    });
  }

  const live = [...listed.values()].flat().filter((d) => isLive(d.data) && typeof d.data.currentVersion === "string" && safeSegment(d.data.currentVersion));
  const versions = new Map<string, DocumentData>();
  for (let i = 0; i < live.length; i += 100) {
    const chunk = live.slice(i, i + 100);
    const snaps = await db.getAll(...chunk.map((d) => docRef(db, asDocId(d.id)).collection("versions").doc(String(d.data.currentVersion))));
    snaps.forEach((snap, j) => {
      const v = snap.data();
      if (snap.exists && v && typeof v.entry === "string") versions.set(chunk[j].id, v);
    });
  }

  /** Each folder's live documents' names, and its live subfolders': what a unit coming in beside them meets. */
  const names: ArrivalInput["names"] = {};
  const namesIn = (id: string) => (names[id] ??= { documents: [], folders: [], unsent: [] });
  for (const x of folders) if (x.parentId !== null) namesIn(x.parentId).folders.push(x.name);
  const bucket = (): ListingBucket & { file(key: string): { download(): Promise<[Buffer]> } } =>
    admin.storage().bucket(bucketName()) as unknown as ListingBucket & { file(key: string): { download(): Promise<[Buffer]> } };
  const laid: LaidDoc[] = [];
  for (const x of folders) {
    const here = listed.get(x.id) ?? [];
    const wanted = here.filter((d) => isLive(d.data) && versions.has(d.id) && fileNameIn(d.data) === null).map((d) => ({ id: d.id, format: formatOf(versions.get(d.id)!) }));
    const given = wanted.length > 0 ? seededNames({ folders: (children.get(x.id) ?? []).map((c) => c.data), docs: here }, wanted) : new Map<string, string>();
    for (const d of here) {
      if (!isLive(d.data)) continue;
      const fileName = fileNameIn(d.data) ?? given.get(d.id);
      if (fileName === undefined) continue;
      namesIn(x.id).documents.push(fileName);
      const version = versions.get(d.id);
      if (!version) continue;
      let files: VersionFile[];
      try {
        files = await versionFiles(asDocId(d.id), String(d.data.currentVersion), version, { getFiles: (q) => bucket().getFiles(q) });
      } catch (error) {
        // One whose version names no file it could hold sends nothing, as the send finds it.
        if (error instanceof Error && error.message.startsWith("invalid")) continue;
        throw error;
      }
      const kind = kindOf(d.data);
      const format = formatOf(version);
      const entry = typeof version.entry === "string" ? version.entry : null;
      const sourceEntry = typeof version.sourceEntry === "string" ? version.sourceEntry : null;
      const layout = layoutOf({ kind, format, fileName, dir: x.dir, files: files.map((v) => ({ rel: v.rel, size: v.size ?? 0, ...(v.sha256 ? { sha256: v.sha256 } : {}) })), entry, sourceEntry });
      const path = layout.directory ? joinRepo(x.dir, directoryOf(kind, fileName)) : joinRepo(x.dir, fileName);
      const page = sourceEntry ?? (format === "markdown" ? "index.md" : entry ?? "index.html");
      const pageAt = layout.paths.find((l) => l.rel === page)?.repoPath;
      // Refused `ignored` where it goes, or by its page: nothing of it goes (lib/github/send.ts `leftAlone`).
      if (ignored(path, layout.directory) || (pageAt !== undefined && ignored(pageAt, false))) continue;
      const byRel = new Map(files.map((v) => [v.rel, v]));
      const sends = new Map<string, VersionFile>();
      for (const l of layout.paths) {
        const v = byRel.get(l.rel)!;
        // GitHub can't hold one over 100 MB, so it never goes; nor does one .bikeshedignore matches.
        if ((v.size === undefined || v.size <= MAX_FILE_BYTES) && !ignored(l.repoPath, false)) sends.set(l.repoPath, v);
      }
      if (sends.size > 0) laid.push({ id: d.id, path, directory: layout.directory, files: sends });
    }
  }
  return { folders, names, laid, bucket };
}

/**
 * The branch beneath a mapping's path as connecting compares it, by key, so
 * a spelling only letter case or Unicode form tells apart meets its other:
 * each file, each directory with every spelling the branch has of it, and
 * every file beneath each directory. What every folder leaves out and what
 * .bikeshedignore matches are no part of it, since nothing is sent there or
 * taken from there.
 */
function branchBeneath(view: BranchView, root: string) {
  const files = new Map<string, string[]>();
  const dirs = new Map<string, string[]>();
  const under = new Map<string, string[]>();
  const add = (m: Map<string, string[]>, k: string, p: string) => {
    const list = m.get(k);
    if (!list) m.set(k, [p]);
    else if (!list.includes(p)) list.push(p);
  };
  const rootKey = pathKey(root);
  const depth = root === "" ? 0 : root.split("/").length;
  for (const p of view.tree.keys()) {
    const k = pathKey(p);
    if (k === rootKey || !within(k, rootKey)) continue;
    const parts = p.split("/");
    if (isLeftOut(parts.slice(depth).join("/")) || view.ignored(p, false)) continue;
    add(files, k, p);
    for (let i = depth + 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join("/");
      add(dirs, pathKey(d), d);
      add(under, d, p);
    }
  }
  for (const list of [...files.values(), ...dirs.values()]) list.sort(byString);
  return { files, dirs, under };
}

/**
 * A folder that isn't empty compared with what its path holds (call 10), by
 * exact path and git SHA, each document laid out as the send lays it out
 * under the name its first pass gives it (`treeOf`):
 *
 * - a document, or a folder, GitHub has only in another letter case or
 *   Unicode form, or has as a file where Bikeshed has a folder or the other
 *   way round, refuses, naming the first by Bikeshed's path;
 * - a document none of whose paths GitHub has is sent;
 * - one GitHub has is compared, its bytes read for each file both sides have
 *   at one path; more than `CONNECT_COMPARE_DOCS` such documents, or more
 *   than `CONNECT_COMPARE_BYTES` of their bytes, refuse before any is read;
 * - one whose file GitHub has with other bytes, or as a link or a submodule,
 *   or whose directory GitHub has a file more in, differs, and refuses,
 *   naming the first by path and counting the rest; every other is the same
 *   on both sides, or the same but for files GitHub lacks, which it sends.
 *
 * What is the same is adopted by the send with no commit and no version
 * (lib/github/outbound.ts), and what GitHub has at no document's path comes
 * in; the counts are what that leaves: the classification of the path once
 * every document here has a record, weighed against the names this folder
 * holds as the arrivals plan weighs it (lib/github/arrivals.ts).
 */
async function compared(
  db: Firestore,
  repo: VerifiedRepo,
  branch: string,
  view: BranchView,
  f: { id: string; data: DocumentData; path: string; space: Kind },
): Promise<Judged | string> {
  const name = folderName(f.data);
  const { folders, names, laid, bucket } = await treeOf(db, f, view.ignored);
  const gh = branchBeneath(view, f.path);

  /** What refuses by name, by Bikeshed's path: the first in path order is said. */
  const byName: { at: string; words: string }[] = [];
  const letterCase = (mine: string, theirs: string) => byName.push({ at: mine, words: `${mine} in ${name} and ${theirs} on ${branch} differ only in letter case. Rename one of them.` });
  const kindAt = (path: string) => byName.push({ at: path, words: `${path} is a folder on one side and a document on the other. Rename one of them.` });
  // The mapping's own path is judged above.
  for (const x of folders.slice(1)) {
    const k = pathKey(x.dir);
    const spelt = gh.dirs.get(k);
    if (gh.files.has(k)) kindAt(x.dir);
    else if (spelt && !spelt.includes(x.dir)) letterCase(x.dir, spelt[0]);
  }
  type Pair = { path: string; entry: InboundEntry & { size?: number } };
  const both: { doc: LaidDoc; pairs: Pair[]; differs: boolean; partial: boolean }[] = [];
  const sent: LaidDoc[] = [];
  for (const d of laid) {
    const k = pathKey(d.path);
    if (d.directory ? gh.files.has(k) : gh.dirs.has(k)) {
      kindAt(d.path);
      continue;
    }
    const spelt = (d.directory ? gh.dirs : gh.files).get(k);
    if (!spelt) {
      sent.push(d);
      continue;
    }
    if (!spelt.includes(d.path)) {
      letterCase(d.path, spelt[0]);
      continue;
    }
    if (!d.directory) {
      both.push({ doc: d, pairs: [{ path: d.path, entry: view.tree.get(d.path)! }], differs: false, partial: false });
      continue;
    }
    const mine = new Map([...d.files.keys()].map((p) => [pathKey(p), p]));
    const met = new Set<string>();
    const pairs: Pair[] = [];
    let differs = false;
    for (const q of gh.under.get(d.path) ?? []) {
      const p = mine.get(pathKey(q));
      // A file more in its directory on GitHub: what the directory holds differs.
      if (p === undefined) differs = true;
      else if (p !== q) letterCase(p, q);
      else {
        met.add(p);
        pairs.push({ path: p, entry: view.tree.get(q)! });
      }
    }
    both.push({ doc: d, pairs, differs, partial: [...d.files.keys()].some((p) => !met.has(p)) });
  }
  if (byName.length > 0) return byName.sort((a, b) => byString(a.at, b.at))[0].words;

  const tooMany = `${name} and ${named(f.path, repo.fullName)} on ${branch} share too many pages to compare while connecting. Connect an empty folder, or move some documents out first.`;
  const weight = both.reduce((n, c) => n + c.pairs.reduce((m, x) => m + (c.doc.files.get(x.path)!.size ?? 0), 0), 0);
  if (both.length > CONNECT_COMPARE_DOCS || weight > CONNECT_COMPARE_BYTES) return tooMany;
  for (const c of both) {
    for (const { path, entry } of c.pairs) {
      const size = c.doc.files.get(path)!.size;
      // A link, a submodule, or another size: not the same file, whatever its bytes.
      if (entry.type !== "blob" || !IMPORTED_MODES.includes(entry.mode) || (entry.size !== undefined && size !== undefined && entry.size !== size)) c.differs = true;
    }
  }
  const reads = both.filter((c) => !c.differs).flatMap((c) => c.pairs.map((x) => ({ c, ...x })));
  let next = 0;
  let read = 0;
  const reader = async (): Promise<void> => {
    while (next < reads.length && read <= CONNECT_COMPARE_BYTES) {
      const r = reads[next++];
      if (r.c.differs) continue;
      let bytes: Buffer;
      try {
        [bytes] = await bucket().file(r.c.doc.files.get(r.path)!.key).download();
      } catch (error) {
        // Missing from Storage: the send carries nothing of it, so it is not the same as GitHub's.
        if ((error as { code?: unknown } | null)?.code !== 404) throw error;
        r.c.differs = true;
        continue;
      }
      read += bytes.length;
      if (gitBlobSha(bytes) !== r.entry.sha) r.c.differs = true;
    }
  };
  await Promise.all(Array.from({ length: Math.min(READS_AT_ONCE, reads.length) }, reader));
  // Sizes the version didn't say: what was read is what counts.
  if (read > CONNECT_COMPARE_BYTES) return tooMany;
  const differing = both.filter((c) => c.differs).map((c) => c.doc.path).sort(byString);
  if (differing.length === 1) return `${differing[0]} is in ${name} and on ${branch}, and they differ. Make them the same, rename one, or connect an empty folder.`;
  if (differing.length > 1) return `${differing[0]} and ${differing.length - 1} more are in ${name} and on ${branch}, and they differ. Make them the same, rename them, or connect an empty folder.`;

  // Once the first passes are done, every document here laid out has a record: what each holds on the branch is its, and what is
  // left is what comes in, or doesn't, beside the names this folder holds.
  const claimed = new Set(laid.flatMap((d) => [...d.files.keys(), ...(d.directory ? [d.path] : [])]));
  const known = new Set(folders.map((x) => x.dir));
  const after = classify({ root: f.path, space: f.space, entries: view.tree, ignored: view.ignored, known: { folders: known, claimed } });
  const plan = planArrivals({
    mapping: { folderId: f.id, path: f.path, space: f.space },
    classified: after,
    folders: Object.fromEntries(folders.map((x) => [x.id, { parentId: x.parentId, name: x.name, dir: x.dir }])),
    names,
    reservations: {},
    claimed: [...claimed].filter((p) => !view.ignored(p, view.directories.has(p))).sort(byString),
  });
  const coming = plan.actions.flatMap((a) => (a.kind === "create" ? [a.unit] : []));
  const directories = shownDirectories(after, claimed, (d) => view.directories.has(d));
  const counts = countsOf({ ...after, units: coming, folders: madeFor(coming, f.path, known), notSynced: plan.notSynced }, eligibility({ root: f.path, entries: view.tree, ignored: view.ignored, directories }), {
    matched: both.filter((c) => !c.partial).length,
    sent: sent.length + both.filter((c) => c.partial).length,
  });
  return { counts, notSynced: plan.notSynced.map((n) => ({ path: n.path, reason: n.reason })), refusal: null };
}

/** The folders bringing `units` in makes: every directory on the way to one, beneath the mapping's path, that no folder here is at. */
function madeFor(units: Unit[], root: string, known: ReadonlySet<string>): string[] {
  const prefix = root === "" ? "" : `${root}/`;
  const made = new Set<string>();
  for (const u of units) for (let d = u.dir; d.length > root.length && d.startsWith(prefix); d = dirOf(d)) if (!known.has(d)) made.add(d);
  return [...made].sort(byString);
}

/** A public or internal repository refusing a folder that isn't public now: connect's words, and the preview's. */
const notPublic = (repo: { fullName: string; visibility: string }, name: string) =>
  `${repo.fullName} is ${repo.visibility} on GitHub, and ${name} isn't public here. Make ${name} public first, or choose a private repository.`;

/** Anyone at all can read it now: a public entry in its reach, its own or a folder's above it, that has not ended. An unlisted one needs its link. */
export function publicNow(data: DocumentData, nowMs: number): boolean {
  return openedReach(data as FolderAclData, null, nowMs).some((e) => e.visibility === "public");
}

/**
 * Whether a repository of this visibility may hold a document somebody else
 * listed in one of its synced folders: any one, when the repository is
 * private; to a public or internal one, only one public itself now, by its
 * own setting or its home folder's, and never one past its date, whatever
 * reaches it (rulings R47, R55). A listing never makes it public (ADR 0055).
 * `home` reads its home folder, asked only when that decides. The send holds
 * by it (`public-repo`), and a filing's dry run answers it (`github.withheld`),
 * so what the Move dialog says is what the send then does (SPEC §27).
 */
export async function repoMayHold(
  repoVisibility: unknown,
  data: DocumentData,
  home: (folderId: string) => Promise<DocumentData | undefined>,
  nowMs: number,
): Promise<boolean> {
  if (repoVisibility === "private") return true;
  if (isExpired(data as DocAclData, nowMs)) return false;
  return publicByHome(data, home, nowMs);
}

/**
 * Whether a document is public now by its own level or its home folder's
 * reach, its date aside: `repoMayHold` once the date is asked, and what the
 * last check before a public or internal commit reads a document at home in
 * a synced tree by, since one past its date still goes from there, as the
 * loop chose it (ruling R92). `home` reads its home folder, asked only when
 * that decides.
 */
export async function publicByHome(data: DocumentData, home: (folderId: string) => Promise<DocumentData | undefined>, nowMs: number): Promise<boolean> {
  if (docVisibility(data as DocAclData) === "public") return true;
  const homeId = data.folderId;
  if (typeof homeId !== "string" || !safeSegment(homeId)) return false;
  const found = await home(homeId);
  return !!found && publicNow(found, nowMs);
}

const ancestorsOf = (data: DocumentData): string[] => (Array.isArray(data.ancestors) ? data.ancestors.filter((a): a is string => typeof a === "string") : []);

interface Mapped {
  id: string;
  path: string;
  data: DocumentData;
}

/**
 * Mappings never nest (SPEC §27). Neither the folder nor any folder above it
 * carries a marker, nothing beneath it is a mapping root, and within one
 * request no folder is listed twice or holds another. A folder above is named
 * only when the caller can read it; anything beneath, its owner can.
 */
function refuseNested(
  ctx: ManagementContext,
  mapped: Mapped[],
  records: Map<string, DocumentData | undefined>,
  beneath: Map<string, DocumentSnapshot | null>,
): void {
  for (const f of mapped) {
    const name = folderName(f.data);
    if (isMappingRoot(f.id, f.data)) throw new ManagementError(409, `${name} is already synced with GitHub.`);
    const marker = markerOf(f.data) ?? ancestorsOf(f.data).map((id) => markerOf(records.get(id))).find((m) => m !== null) ?? null;
    if (marker) {
      const root = records.get(marker.root);
      const shown = root && canReadFolder(root as FolderAclData, ctx.caller.uid, ctx.caller.emailLower) ? folderName(root) : "a folder";
      throw new ManagementError(409, `${name} is inside ${shown}, which is synced with GitHub.`);
    }
    const held = beneath.get(f.id);
    if (held) throw new ManagementError(409, `${name} holds ${folderName(held.data() ?? {})}, which is synced with GitHub on its own.`);
  }
  const seen = new Set<string>();
  for (const f of mapped) {
    if (seen.has(f.id)) throw new ManagementError(409, `${folderName(f.data)} is in the list twice.`);
    seen.add(f.id);
  }
  for (const outer of mapped) {
    for (const inner of mapped) {
      if (ancestorsOf(inner.data).includes(outer.id)) {
        throw new ManagementError(409, `${folderName(outer.data)} holds ${folderName(inner.data)}: connect one of them, not both.`);
      }
    }
  }
}

/** No two mappings of one connection share a repository path or hold one another's: within the request, then against every claim the connection has. */
function refuseOverlap(paths: string[], claimed: string[], repo: string, branch: string): void {
  for (let i = 0; i < paths.length; i++) {
    for (let j = i + 1; j < paths.length; j++) {
      if (overlaps(paths[i], paths[j])) {
        throw new ManagementError(409, `${named(paths[i], repo, true)} and ${named(paths[j], repo)} overlap: each mapping needs a folder of its own in the repository.`);
      }
    }
  }
  for (const path of paths) {
    const other = claimed.find((c) => overlaps(path, c));
    if (other !== undefined) throw new ManagementError(409, `${named(path, repo, true)} on ${branch} overlaps ${named(other, repo)}, which is already connected.`);
  }
}

/** What connecting and its preview have read and decided once the tree is read. */
interface Readied {
  want: Asked;
  loaded: { id: string; data: DocumentData }[];
  repo: VerifiedRepo;
  /** Each mapping's path, normalised, in the request's order. */
  paths: string[];
  view: BranchView;
}

/**
 * Connect's steps 1 to 5 (below), each refusing as connect does, then the
 * branch's whole tree and its .bikeshedignore, each read once: what `connect`
 * and `preview` share, so the preview never reads a tree its caller could not
 * connect.
 */
async function readied(ctx: ManagementContext, body: Record<string, unknown>): Promise<Readied> {
  const want = asked(body);
  const loaded = [];
  for (const m of want.mappings) loaded.push(await load(ctx, "folder", m.folderId, true));
  for (const f of loaded) await refuseUnconnectable(ctx.db, f.id, f.data);
  // A folder listed twice is refused below; its problems are listed once.
  const problems = new Map<string, NameProblem>();
  for (const f of loaded) {
    for (const p of folderNameProblems({ id: f.id, name: String(f.data.name ?? "") }, await foldersBeneath(ctx.db, f.id))) problems.set(`${p.entry}\n${p.why}`, p);
  }
  refuseNameProblems([...problems.values()]);
  const verified = await verifiedFor(ctx.db, ctx.caller.uid, want.state);
  if (!verified) throw gone();
  const repo = verified.repos.find((r) => r.id === want.repoId);
  if (!repo) throw new ManagementError(409, NOT_PUSHABLE);
  const treeSha = await branchTree(repo, want.branch);
  const paths = want.mappings.map((m) => repoPathOf(m.path));
  const tree = await wholeTree(repo, want.branch, treeSha);
  return { want, loaded, repo, paths, view: viewOf(tree, await ignoredBy(repo, tree)) };
}

/**
 * `connect`: map each folder to a path on `branch` of a repository the link
 * verified, refusing in this order, each with a 409 in plain words unless
 * said otherwise:
 *
 * 1. every folder is the caller's (404 or 403, bare, as `load` answers);
 * 2. none is in the Trash or built in, and every folder beneath each has a
 *    name that works on every computer and no folder beside it shares in
 *    any case, its own name aside, which is the mapping's path; up to ten
 *    are listed, by their paths, in `names` too;
 * 3. the repository is one the caller's live link verified (a link that is
 *    not theirs, expired or spent is 404);
 * 4. the branch exists;
 * 5. each path is a folder path, never `.github`;
 * 6. each path is a folder on the branch, or nothing yet; no other spelling
 *    of it holds pages; and one that holds pages, anything the preview shows
 *    coming in or not syncing, is connected to an empty folder (`judge`);
 * 7. a public or internal repository has every folder public now;
 * 8. no mapping nests on Bikeshed's side;
 * 9. no two paths overlap on the repository's.
 *
 * GitHub is read before the transaction, which reads only Firestore: the
 * link, the connection, every claim it has, each folder, the folders above
 * them, any mapping of theirs and any mapping root beneath them. On what it
 * read it checks 1 and 2 again, all but the names, and decides 7 to 9, which
 * only it does, so the order above is the order of the answers. The names
 * are read once per tree, before GitHub is asked, and never in the
 * transaction: a tree can be thousands of folders. It increments
 * `claimsVersion`, which every connect of this connection writes, so two of
 * them never commit on one view of its claims. A connect of a folder beneath
 * another reads the folder above, which a connect of that folder writes; the
 * other way round, the query for roots beneath is what a concurrent connect
 * changes. A refusal writes nothing.
 *
 * Connecting is not an edit: a folder's `updatedAt` is left alone. The root
 * marker carries the mapping's state; marking what lies beneath is the
 * reconciler's, which the kick after the transaction asks for.
 */
export async function connectFolders(ctx: ManagementContext, body: Record<string, unknown>): Promise<Connected> {
  const { want, loaded, repo, paths, view } = await readied(ctx, body);
  for (const [i, f] of loaded.entries()) {
    const { refusal } = await judge(ctx.db, repo, want.branch, view, { id: f.id, data: f.data, path: paths[i] });
    if (refusal !== null) throw new ManagementError(409, refusal);
  }

  const state = want.state as string;
  const { db } = ctx;
  const { branch } = want;
  const conn = connectionId(repo.id, branch);
  const connRef = db.collection("githubConnections").doc(conn);
  const linkRef = links(db).doc(state);
  const folders = db.collection("folders");
  const ids = loaded.map((f) => f.id);

  const done = await db.runTransaction(async (tx) => {
    const proof = verifiedOf((await tx.get(linkRef)).data(), ctx.caller.uid, Date.now());
    const chosen = proof?.repos.find((r) => r.id === repo.id);
    if (!proof || !chosen) throw gone();
    const had = await tx.get(connRef);
    const claimed = (await tx.get(db.collection("githubPaths").where("conn", "==", conn))).docs
      .map((d) => d.data().path)
      .filter((p): p is string => typeof p === "string");
    const mapped: Mapped[] = [];
    for (const [i, id] of ids.entries()) {
      const snap = await tx.get(folders.doc(id));
      if (!snap.exists) throw new ManagementError(404, `no folder with id "${id}"`);
      mapped.push({ id, path: paths[i], data: snap.data() ?? {} });
    }
    const records = new Map<string, DocumentData | undefined>(mapped.map((f) => [f.id, f.data]));
    for (const id of new Set(mapped.flatMap((f) => ancestorsOf(f.data)))) {
      if (!records.has(id)) records.set(id, (await tx.get(folders.doc(id))).data());
    }
    const existing = new Map<string, DocumentData | undefined>();
    for (const id of new Set(ids)) existing.set(id, (await tx.get(connRef.collection("mappings").doc(id))).data());
    const beneath = new Map<string, DocumentSnapshot | null>();
    for (const id of new Set(ids)) beneath.set(id, await mappingRootBeneath(db, id, tx));

    for (const f of mapped) {
      if (!canManageFolder(f.data as FolderAclData, ctx.caller.emailLower)) throw new ManagementError(403, "only the owner can manage this folder");
      refuseTrashed("folder", f.data);
      if (platformRootAmong(f.id, f.data, records.get(spaceRootId(f.id, f.data)), { trashedToo: true }) !== null) throw new ManagementError(409, BUILT_IN);
    }
    if (chosen.visibility !== "private") {
      const nowMs = Date.now();
      for (const f of mapped) {
        if (!publicNow(f.data, nowMs)) throw new ManagementError(409, notPublic(chosen, folderName(f.data)));
      }
    }
    refuseNested(ctx, mapped, records, beneath);
    for (const f of mapped) {
      const old = existing.get(f.id);
      if (old) {
        const name = folderName(f.data);
        throw new ManagementError(409, old.state === "removing" ? `${name} is still being disconnected from GitHub. Try again in a few minutes.` : `${name} is already synced with GitHub.`);
      }
    }
    refuseOverlap(paths, claimed, chosen.fullName, branch);

    const fields = {
      repoId: chosen.id, repoFullName: chosen.fullName, private: chosen.private, visibility: chosen.visibility, branch, installationId: chosen.installationId,
    };
    if (!had.exists) {
      tx.create(connRef, { ...fields, state: "active", createdAt: FieldValue.serverTimestamp(), claimsVersion: 1 });
    } else {
      // Every connect writes this record, so two never commit on one view of its claims.
      const was = had.data() ?? {};
      const patch: Record<string, unknown> = { claimsVersion: FieldValue.increment(1) };
      for (const [k, v] of Object.entries(fields)) if (was[k] !== v) patch[k] = v;
      // A pause is the reconciler's to clear, with its reason.
      if (was.state !== "active" && was.state !== "paused") patch.state = "active";
      tx.update(connRef, patch);
    }
    for (const f of mapped) {
      tx.create(db.collection("githubPaths").doc(pathId(chosen.id, branch, f.path)), { conn, repoId: chosen.id, branch, path: f.path, folderId: f.id });
      tx.create(connRef.collection("mappings").doc(f.id), {
        ownerUid: ctx.caller.uid, ownerEmail: ctx.caller.emailLower, githubUserId: proof.githubUserId, githubLogin: proof.login,
        path: f.path, space: kindOf(f.data), state: "marking", createdAt: FieldValue.serverTimestamp(),
      });
      tx.update(folders.doc(f.id), { sync: { root: f.id, conn, isRoot: true, state: "marking", repo: chosen.fullName, branch, path: f.path } });
    }
    tx.delete(linkRef);
    return { repo: chosen.fullName, branch, mappings: mapped.map((f) => ({ folderId: f.id, path: f.path, state: "marking" as const })) };
  });

  try {
    await kick(db, state, { conn, source: "connect", ref: String(repo.id), type: "connect", at: Timestamp.now() });
  } catch (error) {
    // Each root's marker is a folder write, which kicks the connection too, so the connect stands.
    console.warn(`[github] connect: the kick failed: ${cause(error)}`);
  }
  return done;
}

// --- What connecting will bring in ------------------------------------------

/** What a mapping's path holds, by what each comes into Bikeshed as, as a pass's classification reads it (lib/github/classify.ts). */
export interface PreviewCounts {
  markdown: number;
  markdownBundles: number;
  html: number;
  htmlBundles: number;
  folders: number;
  templates: number;
  designs: number;
  notSynced: number;
  /** Other files a loose page there may show, so they come in only with a page that shows them (lib/github/shown.ts `eligibility`). */
  ifShown: number;
  /** Other files no page may show: left alone. */
  leftAlone: number;
  /** Documents here the path holds exactly as they are, which the first pass adopts with no commit and no version. */
  matched: number;
  /** Documents here the path holds nothing of, or not all of, which the first pass sends. */
  sent: number;
}

export interface PreviewRow {
  folderId: string;
  path: string;
  counts: PreviewCounts;
  /** The first pages that won't sync, in path order, at most `PREVIEW_NAMED`; `counts.notSynced` says how many there are. */
  notSynced: { path: string; reason: string }[];
  /** What connecting would refuse this row with, in its words. */
  refusal?: string;
}

/** The most pages that won't sync a preview's row names. */
const PREVIEW_NAMED = 5;
const COUNTED: Record<UnitKind, keyof PreviewCounts> = {
  markdown: "markdown",
  "markdown-bundle": "markdownBundles",
  html: "html",
  "html-bundle": "htmlBundles",
  template: "templates",
  design: "designs",
};

/**
 * A classification counted: each unit by its kind, and each file no unit holds as coming in only if shown, by `eligible`, or left
 * alone; and the documents here that are the same on both sides, and that go (`both`), none for an empty folder.
 */
function countsOf(
  c: Pick<Classified, "units" | "folders" | "leftAlone"> & { notSynced: unknown[] },
  eligible: (path: string) => boolean,
  both: Pick<PreviewCounts, "matched" | "sent"> = { matched: 0, sent: 0 },
): PreviewCounts {
  const ifShown = c.leftAlone.filter(eligible).length;
  const counts: PreviewCounts = {
    markdown: 0, markdownBundles: 0, html: 0, htmlBundles: 0, folders: c.folders.length, templates: 0, designs: 0,
    notSynced: c.notSynced.length, ifShown, leftAlone: c.leftAlone.length - ifShown, ...both,
  };
  for (const u of c.units) counts[COUNTED[u.kind]] += 1;
  return counts;
}

/**
 * What the root's .bikeshedignore leaves alone, read as a pass reads it
 * (lib/github/send.ts `readIgnore`): none, or a link or a submodule, leaves
 * nothing alone. One over 1 MiB can't say what it leaves alone, which the
 * first pass would pause `ignore-too-large` for, so neither connecting nor
 * the preview can say what a path holds: both refuse in the pause's words.
 */
async function ignoredBy(repo: VerifiedRepo, tree: WholeTree): Promise<(path: string, dir: boolean) => boolean> {
  const entry = tree.get(IGNORE_FILE);
  if (!entry || entry.type !== "blob" || !IMPORTED_MODES.includes(entry.mode)) return () => false;
  // The pause's own words (app/src/workspace/sync.ts `pauseWhy`), word for word: nothing was changed here either.
  const tooLarge = () => new ManagementError(409, `${IGNORE_FILE} in ${repo.fullName} is over 1 MB, so Bikeshed can't tell what to leave alone. Nothing was changed. Make it smaller on GitHub.`);
  if (entry.size !== undefined && entry.size > IGNORE_MAX_BYTES) throw tooLarge();
  let bytes: Buffer;
  try {
    bytes = await installationApi(repo.installationId, repo.id).raw(`${repoRoute(repo.fullName)}/git/blobs/${encodeURIComponent(entry.sha)}`, { maxBytes: IGNORE_MAX_BYTES });
  } catch (error) {
    if (error instanceof GithubError && error.tooLarge) throw tooLarge();
    throw unanswered(error);
  }
  return ignoring(parseIgnore(bytes.toString("utf8")));
}

/**
 * `preview`: connect's body, and what each mapping would bring in, writing
 * nothing. It refuses as connect does up to the tree and its ignore file
 * (`readied`), so nobody reads a tree they could not connect, and the link is
 * neither spent nor claimed. Each row is judged as connect judges it
 * (`judge`): the counts of what the first pass would make of the path, the
 * first five pages that won't sync, and connect's words as `refusal` for a
 * file in the way or pages in a folder that isn't empty, then for a folder
 * that isn't public for a public or internal repository. Nesting and overlap
 * are connect's own to decide, in its transaction.
 */
export async function previewMappings(ctx: ManagementContext, body: Record<string, unknown>): Promise<{ rows: PreviewRow[] }> {
  const { want, loaded, repo, paths, view } = await readied(ctx, body);
  const nowMs = Date.now();
  const rows: PreviewRow[] = [];
  for (const [i, f] of loaded.entries()) {
    const path = paths[i];
    const judged = await judge(ctx.db, repo, want.branch, view, { id: f.id, data: f.data, path });
    const refusal = judged.refusal ?? (repo.visibility !== "private" && !publicNow(f.data, nowMs) ? notPublic(repo, folderName(f.data)) : null);
    const notSynced = judged.notSynced.slice(0, PREVIEW_NAMED);
    rows.push({ folderId: f.id, path, counts: judged.counts, notSynced, ...(refusal !== null ? { refusal } : {}) });
  }
  return { rows };
}
