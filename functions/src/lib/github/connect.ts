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
 *
 * Nothing is made on GitHub before `connect`, and then only what was asked
 * for: a new branch, from a branch the repository has, or the first commit
 * of a repository that has none. `branches` and `folders` read what the
 * person chooses from, and write nothing.
 */

import { randomBytes } from "node:crypto";
import type { DocumentData, DocumentSnapshot, Firestore, Query } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { githubAppSlug, githubClientId } from "../../config";
import { canManageFolder, canReadFolder, isExpired, isPurged, isTrashed, openedReach, visibilityOf as docVisibility, type DocAclData, type FolderAclData } from "../acl";
import { kindOf, type Kind } from "../folders";
import { safeSegment } from "../http";
import { folderName, foldersBeneath, load, ManagementError, mappingRootBeneath, refuseNameProblems, refuseTrashed, type ManagementContext } from "../management";
import { platformRootAmong, platformRootOf, spaceRootId } from "../platform";
import { classify } from "./classify";
import { exchangeCode, GithubError, installationApi, installationToken, userApi, webBase, type GithubApi, type Paged } from "./client";
import { compared, CONNECT_DEADLINE_MS, CONNECT_TOO_LONG, connectNow, countsOf, newBudget, pastDeadline, type CompareBudget, type Judged, type PreviewCounts } from "./compare";
import { connectionId, pathId } from "./ids";
import { IGNORE_FILE, IGNORE_MAX_BYTES, ignoring, parseIgnore } from "./ignore";
import { IMPORTED_MODES, type InboundEntry } from "./inbound";
import { kick } from "./kicks";
import { isMappingRoot, markerOf } from "./marker";
import { folderNameProblems, nameKey, type NameProblem } from "./names";
import { createBranch, PULL_BRANCH_PREFIX } from "./pullio";
import { eligibility, shownDirectories } from "./shown";
import { formatOf, type GitFormat } from "./gitsha";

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
/** An account the App is installed on, and whether on all of its repositories, so a new one needs no more access given. */
export interface InstalledOn {
  login: string;
  all: boolean;
}
export interface Verified {
  githubUserId: number;
  login: string;
  repos: VerifiedRepo[];
  /** Every account the App is installed on that the person can use, one with no repository listed included; absent on a link an earlier release proved. */
  accounts?: InstalledOn[];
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
 * holds may start one, which is how a mapping is added. Without a folder at
 * all, the flow is the welcome page's own and comes back to it: connect
 * never needed the folder. `install` opens the App's install page instead of
 * the sign-in, for a repository it cannot see yet. Neither sends a
 * `redirect_uri`: GitHub uses the App's registered callback, so no address
 * here is derived from a request's Host.
 */
export async function startConnect(ctx: ManagementContext, folderId: unknown, install: boolean): Promise<{ url: string }> {
  let folder: { folderId: string } | Record<string, never> = {};
  if (folderId !== undefined) {
    const { id, data } = await load(ctx, "folder", typeof folderId === "string" ? folderId : "", true);
    await refuseUnconnectable(ctx.db, id, data);
    folder = { folderId: id };
  }
  const state = randomBytes(32).toString("base64url");
  const nowMs = Date.now();
  await links(ctx.db).doc(state).create({
    uid: ctx.caller.uid,
    ...folder,
    createdAt: Timestamp.fromMillis(nowMs),
    expireAt: Timestamp.fromMillis(nowMs + LINK_TTL_MS),
  });
  const url = install
    ? `${webBase()}/apps/${encodeURIComponent(githubAppSlug())}/installations/new?${new URLSearchParams({ state })}`
    : `${webBase()}/login/oauth/authorize?${new URLSearchParams({ client_id: githubClientId(), state })}`;
  return { url };
}

/** The page someone who installed the App from GitHub lands on, and where a flow started there comes back to. */
export const WELCOME = "/welcome/github";

/**
 * Where `GET /github/callback` sends the browser, always a relative address.
 * One read, no write, no exchange.
 *
 * With a state that names a live flow, back to where the flow started, the
 * folder or the welcome page: with the state and the code, for its page to
 * finish with; `github=requested` when GitHub says the person asked an owner
 * to install the App; `github=failed` when GitHub says the person cancelled,
 * or gives no code. Both go in the fragment, never the query: a browser sends
 * no fragment to any server, so the code stays out of the page's request,
 * `docShell`'s log and any cached address. Only this callback's own request
 * carries it, as GitHub sent it.
 *
 * Without one, the welcome page, which is where someone lands who installed
 * the App from GitHub's own page: GitHub signs them in and sends a code with
 * no state of ours. That code is never exchanged and never passed on, since
 * whoever sent the person here could have sent their own; the page starts a
 * flow of its own instead. What the address says chooses only which welcome
 * is shown, `requested`, `expired` for a state that has run out, `installed`
 * for anything GitHub sends after an install, and none for nothing, and it is
 * never shown or trusted: what the person can use comes only from GitHub's own
 * lists, once GitHub has confirmed who they are.
 */
export async function returnAddress(db: Firestore, query: Record<string, unknown>, nowMs = Date.now()): Promise<string> {
  const state = once(query.state);
  const requested = once(query.setup_action) === "request";
  const link = isState(state) ? (await links(db).doc(state).get()).data() : undefined;
  if (isState(state) && live(link, nowMs)) {
    const to = typeof link?.folderId === "string" && link.folderId !== "" ? `/folder/${encodeURIComponent(link.folderId)}` : WELCOME;
    if (requested) return `${to}#github=requested`;
    const code = once(query.code);
    if (query.error !== undefined || !code || code.length > MAX_CODE) return `${to}#github=failed`;
    return `${to}#github=${encodeURIComponent(state)}&code=${encodeURIComponent(code)}`;
  }
  if (requested) return `${WELCOME}#github=requested`;
  if (isState(state)) return `${WELCOME}#github=expired`;
  const installed = query.code !== undefined || query.installation_id !== undefined || ["install", "update"].includes(once(query.setup_action) ?? "");
  return installed ? `${WELCOME}#github=installed` : WELCOME;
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
  const accounts: InstalledOn[] = [];
  const seen = new Set<number>();
  const installations = await api.paged("/user/installations?per_page=100", "installations");
  let incomplete = installations.incomplete;
  for (const installation of installations.items) {
    const installationId = installation?.id;
    // A number, or it never becomes part of a path.
    if (!Number.isSafeInteger(installationId) || installationId <= 0) continue;
    const account = installation?.account?.login;
    if (typeof account === "string" && account !== "") accounts.push({ login: account, all: installation.repository_selection === "all" });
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
  return { githubUserId: user.id, login: user.login, repos, accounts, ...(incomplete ? { incomplete: true as const } : {}) };
}

type Shown = Pick<Verified, "login" | "repos" | "incomplete"> & { accounts: InstalledOn[] };

/** What `finish` and `verified` answer: who the person is on GitHub, what they can push to, where the App is installed, and whether the list is all there. */
export function shown(verified: Verified): Shown {
  return { login: verified.login, repos: verified.repos, accounts: verified.accounts ?? [], ...(verified.incomplete === true ? { incomplete: true as const } : {}) };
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
export async function finishCallback(ctx: ManagementContext, state: unknown, code: unknown): Promise<Shown> {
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
  /** The branch to start `branch` from, when connecting is to make it. */
  from: string | null;
  mappings: { folderId: string; path: string }[];
}

/** A branch name as a request may give one. */
const isBranch = (v: unknown): v is string => typeof v === "string" && v !== "" && v.length <= 255 && !CONTROL.test(v);

/** The request's shape, before anything is read: what is wrong with it is a 400. */
function asked(body: Record<string, unknown>): Asked {
  const { repoId, branch, newBranch, mappings } = body;
  if (typeof repoId !== "number" || !Number.isSafeInteger(repoId) || repoId <= 0) throw new ManagementError(400, "repoId is required");
  if (!isBranch(branch)) throw new ManagementError(400, "branch is required");
  const from = newBranch === undefined ? null : (newBranch as { from?: unknown } | null)?.from;
  if (from !== null && !isBranch(from)) throw new ManagementError(400, "newBranch needs the branch to start from");
  const shaped = (m: unknown): m is { folderId?: unknown; path: string } =>
    !!m && typeof m === "object" && !Array.isArray(m) && typeof (m as { path?: unknown }).path === "string" && (m as { path: string }).path.length <= MAX_PATH;
  if (!Array.isArray(mappings) || mappings.length === 0 || mappings.length > MAX_MAPPINGS || !mappings.every(shaped)) {
    throw new ManagementError(400, `mappings must list 1 to ${MAX_MAPPINGS} folders, each with a folderId and a path`);
  }
  return {
    state: body.state,
    repoId,
    branch,
    from,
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

/** A branch's head: its commit, and the tree that holds. */
interface Head {
  commit: string;
  tree: string;
}

/**
 * Requests as the App on one repository, its installation's token asked for
 * first, so the App no longer reaching the repository is told apart from a
 * branch that is not there: through `installationApi` both are a 404. A 401
 * there is GitHub refusing the App's own JWT, a private key or App id set
 * wrong, which is the deployment's to fix, not the person's.
 */
async function reaching(repo: VerifiedRepo): Promise<GithubApi> {
  try {
    await installationToken(repo.installationId, repo.id);
  } catch (error) {
    if (error instanceof GithubError && error.permanent && error.status !== 401) {
      throw new ManagementError(409, `Bikeshed's GitHub App can't reach ${repo.fullName} any more. Start again from the folder.`);
    }
    throw unanswered(error);
  }
  return installationApi(repo.installationId, repo.id);
}

/** The head of a branch, read as the App, or null for a branch that is not there. */
async function headOf(api: GithubApi, repo: VerifiedRepo, branch: string): Promise<Head | null> {
  let found: { commit?: { sha?: unknown; commit?: { tree?: { sha?: unknown } } } } | null;
  try {
    found = await api.get(`${repoRoute(repo.fullName)}/branches/${branchPath(branch)}`);
  } catch (error) {
    if (error instanceof GithubError && error.status === 404) return null;
    throw unanswered(error);
  }
  const commit = found?.commit?.sha;
  const tree = found?.commit?.commit?.tree?.sha;
  if (typeof commit !== "string" || commit === "" || typeof tree !== "string" || tree === "") throw unanswered(malformed());
  return { commit, tree };
}

const noBranch = (branch: string, repo: VerifiedRepo) => new ManagementError(409, `There's no branch ${branch} in ${repo.fullName}.`);

/** Every branch's name, as many as the client's ten pages hold; none for a repository with no commit yet, which GitHub answers with an empty list. */
async function branchNames(api: GithubApi, repo: VerifiedRepo): Promise<{ names: string[]; incomplete: boolean }> {
  let listed: Paged;
  try {
    listed = await api.paged(`${repoRoute(repo.fullName)}/branches?per_page=100`);
  } catch (error) {
    throw unanswered(error);
  }
  return { names: listed.items.map((b) => b?.name).filter((n): n is string => typeof n === "string" && n !== ""), incomplete: listed.incomplete };
}

/** What connecting makes on GitHub, decided before anything is: nothing, the branch at a commit, or the first commit of an empty repository. */
type Making = { kind: "branch"; commit: string } | { kind: "first" } | null;

const taken = (branch: string, repo: VerifiedRepo) => new ManagementError(409, `There's already a branch ${branch} in ${repo.fullName}. Choose it from the list, or use another name.`);

/**
 * A name git takes for a branch, and not one of Bikeshed's own: its pull
 * requests' branches start `bikeshed/`, and a close of one kicks by that.
 */
function refuseBranchName(branch: string): void {
  if (branch.startsWith(PULL_BRANCH_PREFIX)) throw new ManagementError(409, `Branches that start with ${PULL_BRANCH_PREFIX} are for the pull requests Bikeshed opens. Use another name.`);
  const bad = /[\s~^:?*[\\]|\.\.|@\{|\/\//.test(branch) || branch === "@" || branch.startsWith("-") || branch.startsWith("/") || /[/.]$/.test(branch)
    || branch.split("/").some((s) => s.startsWith(".") || s.endsWith(".lock"));
  if (bad) throw new ManagementError(409, `"${branch}" can't be a branch's name: use letters, numbers, - and /, with no spaces.`);
}

/**
 * The tree a connect starts from, and what it makes to have a branch there.
 * A new branch holds what the one it starts from does. One that is there at
 * the same commit already is the one a connect made that then failed, so it
 * is taken as it is; at any other, it is somebody's. A repository with no
 * branch at all has no commit yet: nothing is on it, and its default branch
 * starts with connecting.
 */
async function startingFrom(repo: VerifiedRepo, want: Pick<Asked, "branch" | "from">): Promise<{ tree: string | null; making: Making }> {
  const api = await reaching(repo);
  if (want.from !== null) {
    refuseBranchName(want.branch);
    const from = await headOf(api, repo, want.from);
    if (!from) throw noBranch(want.from, repo);
    const there = await headOf(api, repo, want.branch);
    if (there && there.commit !== from.commit) throw taken(want.branch, repo);
    return { tree: from.tree, making: there ? null : { kind: "branch", commit: from.commit } };
  }
  const head = await headOf(api, repo, want.branch);
  if (head) return { tree: head.tree, making: null };
  if (want.branch === repo.defaultBranch && (await branchNames(api, repo)).names.length === 0) return { tree: null, making: { kind: "first" } };
  throw noBranch(want.branch, repo);
}

/** The file an empty repository's first commit holds: git keeps no empty commit's folder, and sync reads no name that starts with a dot, so it is never a page. */
const FIRST_FILE = ".gitkeep";

/** Make what `startingFrom` decided. GitHub refusing is in words that leave the person something to do, and never GitHub's own. */
async function make(repo: VerifiedRepo, branch: string, making: NonNullable<Making>): Promise<GitFormat | null> {
  const api = await reaching(repo);
  if (making.kind === "first") {
    try {
      // The one write GitHub takes on a repository with no commit; it makes the default branch, and its commit's name says the
      // repository's format, which nothing else on GitHub's API does.
      const made = await api.put(`${repoRoute(repo.fullName)}/contents/${FIRST_FILE}`, { message: "Start the repository", content: "" });
      return formatOf((made as { commit?: { sha?: unknown } } | null)?.commit?.sha);
    } catch (error) {
      if (error instanceof GithubError && error.permanent && [403, 409, 422].includes(error.status)) {
        throw new ManagementError(409, `GitHub wouldn't let Bikeshed make the first commit in ${repo.fullName}. Add a README to it on GitHub, then try again.`);
      }
      throw unanswered(error);
    }
  }
  let made: "made" | "exists";
  try {
    made = await createBranch(api, repo.id, branch, making.commit);
  } catch (error) {
    if (error instanceof GithubError && error.permanent && [403, 409, 422].includes(error.status)) {
      throw new ManagementError(409, `GitHub wouldn't let Bikeshed make the branch ${branch} in ${repo.fullName}: the repository's rules may stop it, or the name clashes with another branch. Make it on GitHub and choose it from the list, or use another name.`);
    }
    throw unanswered(error);
  }
  // Made by someone in the moment since it was looked for: theirs, unless it holds exactly what this one would.
  if (made === "exists" && (await headOf(api, repo, branch))?.commit !== making.commit) throw taken(branch, repo);
  return formatOf(making.commit);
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
  const { branch } = body;
  const repo = await provedRepo(ctx, body, () => {
    if (!isBranch(branch)) throw new ManagementError(400, "branch is required");
  });
  if (!isBranch(branch)) throw new ManagementError(400, "branch is required");
  const route = repoRoute(repo.fullName);
  const api = await reaching(repo);
  const read = async (path: string, ...none: number[]): Promise<unknown> => {
    try {
      return await api.get(path);
    } catch (error) {
      if (error instanceof GithubError && error.permanent && none.includes(error.status)) return null;
      throw unanswered(error);
    }
  };
  // GitHub's free plan has no rulesets on a private repository, and answers 403 there: none, then, and the flag below says the rest.
  const ruled = await read(`${route}/rules/branches/${branchPath(branch)}`, 403, 404);
  // A branch connecting is to make meets the rule on making one, which a push to one that is there never does.
  const harmless = (type: string) => HARMLESS_RULES.has(type) && !(body.newBranch === true && type === "creation");
  // A ruleset makes the branch read as protected too, so with rules there, their types alone decide.
  if (Array.isArray(ruled) && ruled.length > 0) return { rules: ruled.some((r) => !harmless(String((r as { type?: unknown } | null)?.type))) };
  const found = await read(`${route}/branches/${branchPath(branch)}`, 404);
  return { rules: (found as { protected?: unknown } | null)?.protected === true };
}

/** The repository of the caller's live link that the request names: 400 for a bad request, 404 for a link that isn't theirs, expired or spent, 409 for a repository it didn't prove. */
async function provedRepo(ctx: ManagementContext, body: Record<string, unknown>, shape: () => void = () => {}): Promise<VerifiedRepo> {
  const { repoId } = body;
  if (typeof repoId !== "number" || !Number.isSafeInteger(repoId) || repoId <= 0) throw new ManagementError(400, "repoId is required");
  shape();
  const verified = await verifiedFor(ctx.db, ctx.caller.uid, body.state);
  if (!verified) throw gone();
  const repo = verified.repos.find((r) => r.id === repoId);
  if (!repo) throw new ManagementError(409, NOT_PUSHABLE);
  return repo;
}

/**
 * `branches`: the repository's branches to choose from, the default first
 * and the rest by name, less the ones Bikeshed's own pull requests are on.
 * `empty` says it has no commit yet, so connecting starts its default branch.
 */
export async function listBranches(ctx: ManagementContext, body: Record<string, unknown>): Promise<{ branches: string[]; defaultBranch: string; empty?: true; incomplete?: true }> {
  const repo = await provedRepo(ctx, body);
  const { names, incomplete } = await branchNames(await reaching(repo), repo);
  const { defaultBranch } = repo;
  const branches = names.filter((n) => !n.startsWith(PULL_BRANCH_PREFIX)).sort((a, b) => Number(b === defaultBranch) - Number(a === defaultBranch) || (a < b ? -1 : a > b ? 1 : 0));
  return { branches, defaultBranch, ...(names.length === 0 ? { empty: true as const } : {}), ...(incomplete ? { incomplete: true as const } : {}) };
}

/** The most folders `folders` answers: enough to choose from by typing, and an answer that stays small. */
export const MAX_REPO_FOLDERS = 2000;

/**
 * `folders`: the folders a branch has, by path, to choose a mapping's from:
 * none whose path a mapping couldn't be or whose files sync leaves alone, a
 * name that starts with a dot, `node_modules`, or what the root's
 * .bikeshedignore matches. A repository with no commit yet has none.
 */
export async function listRepoFolders(ctx: ManagementContext, body: Record<string, unknown>): Promise<{ folders: string[]; incomplete?: true }> {
  const { branch } = body;
  const repo = await provedRepo(ctx, body, () => {
    if (!isBranch(branch)) throw new ManagementError(400, "branch is required");
  });
  if (!isBranch(branch)) throw new ManagementError(400, "branch is required");
  const { tree: sha } = await startingFrom(repo, { branch, from: null });
  if (sha === null) return { folders: [] };
  const tree = await wholeTree(repo, branch, sha);
  const view = viewOf(tree, await ignoredBy(repo, tree));
  const usable = (dir: string) => {
    const parts = dir.split("/");
    if (parts.some((s) => s.startsWith(".") || s === "node_modules")) return false;
    return !parts.some((_, i) => view.ignored(parts.slice(0, i + 1).join("/"), true));
  };
  const folders = [...view.directories].filter(usable).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { folders: folders.slice(0, MAX_REPO_FOLDERS), ...(folders.length > MAX_REPO_FOLDERS ? { incomplete: true as const } : {}) };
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
export interface BranchView {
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
      (spellings.get(key) ?? spellings.set(key, []).get(key)!).push(dir);
    }
  }
  for (const list of spellings.values()) list.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { tree, files, directories, spellings, ignored };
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
 *
 * `deadline` is the request's, an absolute time by connecting's clock
 * (compare.ts `connectNow`): the comparing refuses in `CONNECT_TOO_LONG`'s
 * words when it passes before the tree is listed and read.
 */
async function judge(
  db: Firestore,
  repo: VerifiedRepo,
  branch: string,
  view: BranchView,
  f: { id: string; data: DocumentData; path: string },
  budget: CompareBudget,
  deadline: number,
): Promise<Judged> {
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
  const both = await compared(db, repo, branch, view, { ...f, space, name: folderName(f.data) }, budget, deadline);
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
  /** What connecting makes on GitHub first, once nothing refuses. */
  making: Making;
  /** How the repository names its objects, by the tree read; null for one with no commit yet. */
  format: GitFormat | null;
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
  const { tree: treeSha, making } = await startingFrom(repo, want);
  // How the repository names its objects, by its tree's name; one with no commit yet says so only once connecting makes one.
  const format = formatOf(treeSha);
  const paths = want.mappings.map((m) => repoPathOf(m.path));
  const tree: WholeTree = treeSha === null ? new Map() : await wholeTree(repo, want.branch, treeSha);
  return { want, loaded, repo, paths, view: viewOf(tree, await ignoredBy(repo, tree)), making, format };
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
 * 4. the branch exists; or, with `newBranch`, the one it starts from does,
 *    the new name is one git takes, and no other commit holds it; or the
 *    repository has no branch at all and this is its default;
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
 * A branch, or an empty repository's first commit, is made just before that
 * transaction and once all of the above is decided: the same transaction runs
 * first with nothing to write, so what it refuses leaves nothing on GitHub.
 * One made for a connect that then fails is taken as it is when it is tried
 * again.
 *
 * Connecting is not an edit: a folder's `updatedAt` is left alone. The root
 * marker carries the mapping's state; marking what lies beneath is the
 * reconciler's, which the kick after the transaction asks for.
 */
export async function connectFolders(ctx: ManagementContext, body: Record<string, unknown>): Promise<Connected> {
  const deadline = connectNow() + CONNECT_DEADLINE_MS;
  const { want, loaded, repo, paths, view, making, format: read } = await readied(ctx, body);
  let format = read;
  // One budget for the request, across every mapping it holds (ruling 5a-R32), and one deadline, checked before each.
  const budget = newBudget();
  for (const [i, f] of loaded.entries()) {
    if (pastDeadline(deadline)) throw new ManagementError(409, CONNECT_TOO_LONG);
    const { refusal } = await judge(ctx.db, repo, want.branch, view, { id: f.id, data: f.data, path: paths[i] }, budget, deadline);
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

  const settle = (write: boolean) => db.runTransaction(async (tx): Promise<Connected> => {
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
    const answer = { repo: chosen.fullName, branch, mappings: mapped.map((f) => ({ folderId: f.id, path: f.path, state: "marking" as const })) };
    if (!write) return answer;

    const fields = {
      repoId: chosen.id, repoFullName: chosen.fullName, private: chosen.private, visibility: chosen.visibility, branch, installationId: chosen.installationId,
      // SHA-1 is what a connection is without a word (lib/github/gitsha.ts).
      ...(format === "sha256" ? { objectFormat: "sha256" } : {}),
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
    return answer;
  });
  if (making) {
    await settle(false);
    format = (await make(repo, branch, making)) ?? format;
  }
  const done = await settle(true);

  try {
    await kick(db, state, { conn, source: "connect", ref: String(repo.id), type: "connect", at: Timestamp.now() });
  } catch (error) {
    // Each root's marker is a folder write, which kicks the connection too, so the connect stands.
    console.warn(`[github] connect: the kick failed: ${cause(error)}`);
  }
  return done;
}

// --- What connecting will bring in ------------------------------------------

// What a row counts (lib/github/compare.ts), as this module's readers have always found it.
export type { PreviewCounts };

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
/**
 * What the root's .bikeshedignore leaves alone, read as a pass reads it
 * (lib/github/send.ts `readIgnore`): none, or a link or a submodule, leaves
 * nothing alone. One over 1 MiB can't say what it leaves alone, nor can one
 * that costs more to match than a reading of the tree may (lib/github/ignore.ts),
 * which the first pass would pause `ignore-too-large` for, so neither
 * connecting nor the preview can say what a path holds: both refuse in the
 * pause's words, before anything is judged, and nothing is written.
 */
async function ignoredBy(repo: VerifiedRepo, tree: WholeTree): Promise<(path: string, dir: boolean) => boolean> {
  const entry = tree.get(IGNORE_FILE);
  if (!entry || entry.type !== "blob" || !IMPORTED_MODES.includes(entry.mode)) return () => false;
  // The pause's own words (app/src/workspace/sync.ts `pauseWhy`), word for word: nothing was changed here either.
  const tooLarge = () => new ManagementError(409, `${IGNORE_FILE} in ${repo.fullName} is too large or too complex for Bikeshed to check, so Bikeshed can't tell what to leave alone. Nothing was changed. Make it smaller or simpler on GitHub.`);
  if (entry.size !== undefined && entry.size > IGNORE_MAX_BYTES) throw tooLarge();
  let bytes: Buffer;
  try {
    bytes = await installationApi(repo.installationId, repo.id).raw(`${repoRoute(repo.fullName)}/git/blobs/${encodeURIComponent(entry.sha)}`, { maxBytes: IGNORE_MAX_BYTES });
  } catch (error) {
    if (error instanceof GithubError && error.tooLarge) throw tooLarge();
    throw unanswered(error);
  }
  return ignoring(parseIgnore(bytes.toString("utf8")), { tree: tree.keys(), over: tooLarge });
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
 * are connect's own to decide, in its transaction. It keeps connect's
 * deadline: each row not reached by it carries `CONNECT_TOO_LONG`'s words,
 * and no counts.
 */
export async function previewMappings(ctx: ManagementContext, body: Record<string, unknown>): Promise<{ rows: PreviewRow[] }> {
  const deadline = connectNow() + CONNECT_DEADLINE_MS;
  const { want, loaded, repo, paths, view } = await readied(ctx, body);
  const nowMs = Date.now();
  const rows: PreviewRow[] = [];
  // One budget for the request, across every row, as connect counts it (ruling 5a-R32), and one deadline, as connect keeps it.
  const budget = newBudget();
  const none = countsOf({ units: [], folders: [], leftAlone: [], notSynced: [] }, () => false);
  for (const [i, f] of loaded.entries()) {
    const path = paths[i];
    if (pastDeadline(deadline)) {
      rows.push({ folderId: f.id, path, counts: none, notSynced: [], refusal: CONNECT_TOO_LONG });
      continue;
    }
    const judged = await judge(ctx.db, repo, want.branch, view, { id: f.id, data: f.data, path }, budget, deadline);
    if (judged.refusal === CONNECT_TOO_LONG) {
      rows.push({ folderId: f.id, path, counts: none, notSynced: [], refusal: CONNECT_TOO_LONG });
      continue;
    }
    const refusal = judged.refusal ?? (repo.visibility !== "private" && !publicNow(f.data, nowMs) ? notPublic(repo, folderName(f.data)) : null);
    const notSynced = judged.notSynced.slice(0, PREVIEW_NAMED);
    rows.push({ folderId: f.id, path, counts: judged.counts, notSynced, ...(refusal !== null ? { refusal } : {}) });
  }
  return { rows };
}
