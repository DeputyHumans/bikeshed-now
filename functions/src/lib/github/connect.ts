// SPDX-License-Identifier: Apache-2.0
// Connecting folders to GitHub: the link a flow starts, the way back from GitHub, the repositories the person proved they can push to, and the mappings (SPEC §27).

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
 * read first, the branch and then its whole tree once; then one transaction
 * decides on what it reads and writes everything, or nothing.
 */

import { randomBytes } from "node:crypto";
import type { DocumentData, DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { githubAppSlug, githubClientId } from "../../config";
import { canManageFolder, canReadFolder, isExpired, openedReach, visibilityOf as docVisibility, type DocAclData, type FolderAclData } from "../acl";
import { kindOf } from "../folders";
import { safeSegment } from "../http";
import { folderName, foldersBeneath, load, ManagementError, mappingRootBeneath, refuseNameProblems, refuseTrashed, type ManagementContext } from "../management";
import { platformRootAmong, platformRootOf, spaceRootId } from "../platform";
import { exchangeCode, GithubError, installationApi, installationToken, userApi, webBase } from "./client";
import { connectionId, pathId } from "./ids";
import { kick } from "./kicks";
import { isMappingRoot, markerOf } from "./marker";
import { folderNameProblems, nameKey, type NameProblem } from "./names";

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
/** A page Bikeshed would import: Markdown or HTML, in any case. */
const PAGE = /\.(md|markdown|html?)$/i;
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

/**
 * Connecting in this stage needs each path to be a folder, or nothing yet, and
 * to hold no pages: no `.md`, `.markdown`, `.html` or `.htm` file at any depth
 * beneath it. Anything else, a LICENSE or an image, is left alone, and so is
 * anything with a segment starting with a dot, `.github` among them, which
 * sync never imports, writes or deletes. A file or a submodule at the path, or
 * at a folder above it, is no folder, and is named as the branch spells it.
 * Both are judged by `pathKey`, as a clone on macOS or Windows would see them.
 * The branch's whole tree is read once, whatever the number of paths. A tree
 * GitHub truncates, or whose listing is over the client's cap, is too large,
 * which no retry changes.
 */
async function refusePages(repo: VerifiedRepo, branch: string, treeSha: string, paths: string[]): Promise<void> {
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
  const entries = (listed.tree as { path?: unknown; type?: unknown }[]).filter((e): e is { path: string; type: unknown } => typeof e?.path === "string");
  // A submodule stands where a folder would, and nothing can be written beneath it.
  const files = new Map(entries.filter((e) => e.type === "blob" || e.type === "commit").map((e) => [pathKey(e.path), e.path]));
  const pages = entries.filter((e) => e.type === "blob" && PAGE.test(e.path) && !e.path.split("/").some((s) => s.startsWith("."))).map((e) => pathKey(e.path));
  for (const path of paths) {
    const key = pathKey(path);
    const parts = key === "" ? [] : key.split("/");
    for (let i = 1; i <= parts.length; i++) {
      const file = files.get(parts.slice(0, i).join("/"));
      if (file !== undefined) throw new ManagementError(409, `${file} on ${branch} is a file, not a folder.`);
    }
    if (pages.some((p) => within(p, key))) {
      throw new ManagementError(409, `${named(path, repo.fullName, true)} on ${branch} already has pages. Connecting to a folder that has pages comes with importing.`);
    }
  }
}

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
 * 6. no path holds pages yet;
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
  await refusePages(repo, want.branch, treeSha, paths);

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
        if (!publicNow(f.data, nowMs)) {
          const name = folderName(f.data);
          throw new ManagementError(409, `${chosen.fullName} is ${chosen.visibility} on GitHub, and ${name} isn't public here. Make ${name} public first, or choose a private repository.`);
        }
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
