// SPDX-License-Identifier: Apache-2.0
// GitHub sync from the app: whether it is offered, the way to GitHub and back, and what a folder's owner does with a connection (SPEC §27).

import { ApiError, SIGN_IN_AGAIN, get, postWithIdToken, type IdTokenOptions } from "./api";
import { auth } from "./firebase";
import type { DocMeta, DocSync, FolderMeta, ItemReason, SyncMarker, SyncState } from "./types";
import { followable } from "./viewer/outboundLinks";

/**
 * Asking is the session cookie's, as every read is. Every op is a decision,
 * so it is the account on screen's: its ID token, from this page, as the
 * consent page sends its own (functions/src/endpoints/github.ts). Nothing
 * here keeps a GitHub token, or ever sees one.
 */

/** A repository the person proved they can push to with Bikeshed's GitHub App (functions/src/lib/github/connect.ts). */
export interface GitHubRepo {
  id: number;
  fullName: string;
  private: boolean;
  visibility: "public" | "private" | "internal";
  defaultBranch: string;
  installationId: number;
}

/** Who the person is on GitHub, and every repository they may connect, kept by the server for half an hour. */
export interface Verified {
  login: string;
  repos: GitHubRepo[];
  /** Every account the App is on that the person can use, and whether on all its repositories; none from a server before it was sent. */
  accounts?: { login: string; all: boolean }[];
  /** GitHub had more than the server reads, 1,000 to an installation, so a repository may be missing from `repos`. */
  incomplete?: true;
}

/** One folder paired with one path in the repository; `""` is the whole repository. */
export interface MappingChoice {
  folderId: string;
  path: string;
}

/** What `connect` made: every folder marking, the reconciler's from then on. */
export interface Connected {
  repo: string;
  branch: string;
  mappings: { folderId: string; path: string; state: SyncState }[];
}

/** One mapping on a connection that the caller manages, having connected it or owning its folder, as `status` lists them. */
export interface MappingLine {
  folderId: string;
  name: string;
  path: string;
  state: SyncState;
  reason?: string;
  /** For a manager: the documents of this mapping that are not on GitHub as they are here, and the pages there that did not come in (one has no `docId`, and names its Bikeshed `folder`), the first 50, each with what its reason names (SPEC §27), and a document changed, moved or with its page gone on GitHub, or held while its record keeps GitHub's place, the one path of where GitHub has it that decides its words (`there`, none when GitHub removed it whole), with the shape its record has it in beside it (`shape`). A list written before `detail`, `there` or `shape` was carried has none. */
  attention?: { docId?: string; state: string; reason: string; path?: string; detail?: string[]; there?: string[]; shape?: "file" | "directory"; folder?: string; pr?: number }[];
  /** Units of new files from GitHub still to come in, in a later pass; absent when none. */
  arriving?: number;
  /** Documents still to go to GitHub, in this pass or a later one; absent when none. */
  sending?: number;
  /** Exact, where `attention` holds at most 50. */
  attentionCount?: number;
  /** While it is paused `deletes`: how many documents GitHub removed, how many it had removed in the day before, the head that removed them, and the paths of the first 50 (none from a server before they were sent). */
  deletes?: { count: number; earlier?: number; head: string; items?: string[] };
  /** Its own folder is gone from GitHub (`path-gone`), which the connection's pause, when it has one, says nothing of: Put them back on GitHub answers it. */
  gone?: true;
}

/**
 * Where a folder syncs, for anyone who can read it. Whoever manages it, the
 * person who connected it or the folder's owner, also gets `owner` and every
 * mapping they manage on the connection, and nobody else's.
 */
export interface ConnectionStatus {
  repoFullName: string;
  branch: string;
  path: string;
  state: SyncState;
  reason?: string;
  owner?: boolean;
  mappings?: MappingLine[];
}

/** This tab's answers, per account: whether sync is on is the deployment's, not the page's, so it is asked once. */
const availability = new Map<string, Promise<Availability>>();

/** GitHub's own address, where the server names none a page may link to. */
export const GITHUB_WEB = "https://github.com";

/** Whether sync is on, and the address of GitHub's website, which an e2e stack points at its stand-in. */
export interface Availability {
  available: boolean;
  web: string;
  /** The App's slug, which names its page on GitHub, once sync is configured: told to anyone, signed in or not. */
  app?: string;
}

/** A slug as GitHub makes one for an App: letters, digits and inner hyphens, and nothing that could leave its page's address. */
const SLUG = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,98}[A-Za-z0-9])?$/;

/** The server's web address when it is an http or https one, else GitHub's own. */
function webOf(value: unknown): string {
  if (typeof value !== "string") return GITHUB_WEB;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value.replace(/\/+$/, "") : GITHUB_WEB;
  } catch {
    return GITHUB_WEB;
  }
}

/**
 * Whether `account` may sync with GitHub here: only a plain yes from the
 * server is one. Anything else, a refusal, an outage or a page from before
 * sync existed, is no, so the item never shows where the ops would refuse.
 * Asked once per account for the tab, however often the workspace mounts;
 * a failure is not kept, so the next mount asks again.
 */
export function githubAvailability(account: string): Promise<Availability> {
  const known = availability.get(account);
  if (known) return known;
  const asked = get<{ available?: unknown; web?: unknown; app?: unknown }>("/github", {}).then(
    (answer) => ({
      available: answer?.available === true,
      web: webOf(answer?.web),
      ...(typeof answer?.app === "string" && SLUG.test(answer.app) ? { app: answer.app } : {}),
    }),
    () => {
      availability.delete(account);
      return { available: false, web: GITHUB_WEB };
    },
  );
  availability.set(account, asked);
  return asked;
}

/** Forget every answer: what one account may do is not what the next may (App.tsx, as people.ts forgets names). */
export function forgetGitHubAvailability(): void {
  availability.clear();
}

/**
 * Where GitHub's way back left the folder's page: a code to exchange once, a
 * request an organisation's owners now hold, or a refusal
 * (functions/src/lib/github/connect.ts `returnAddress`). All come in the
 * address's fragment, which no browser sends a server, so the folder page's
 * own request, and whatever logs or caches it, never holds the code.
 */
export type GitHubReturn = { kind: "finish"; state: string; code: string } | { kind: "requested" } | { kind: "failed" };

/**
 * Where it left the welcome page: a code to exchange once, for a flow the
 * page started, or only which welcome to show. A word never comes with a
 * code: the server sends on no code that came without the page's own state.
 */
export type WelcomeReturn = { kind: "finish"; state: string; code: string } | { kind: "installed" | "requested" | "expired" | "failed" };

/** The fragment's parameters, `#github=…&code=…` read as a query. */
const fragment = (hash: string) => new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);

/** What a folder page's fragment says about a way back from GitHub, or null when it says nothing. */
export function gitHubReturnOf(hash: string): GitHubReturn | null {
  const params = fragment(hash);
  const github = params.get("github");
  if (github === null) return null;
  if (github === "requested") return { kind: "requested" };
  const code = params.get("code");
  return github !== "failed" && code ? { kind: "finish", state: github, code } : { kind: "failed" };
}

/** What the welcome page's fragment says, or null when it says nothing: a plain visit. */
export function welcomeReturnOf(hash: string): WelcomeReturn | null {
  const params = fragment(hash);
  const github = params.get("github");
  if (github === null) return null;
  if (github === "installed" || github === "requested" || github === "expired" || github === "failed") return { kind: github };
  const code = params.get("code");
  return code ? { kind: "finish", state: github, code } : { kind: "failed" };
}

/**
 * Take both out of the address bar during render, keeping the history entry's
 * state, as `captureAuthorizeRequest` does for `/connect`: before any effect,
 * the router's or analytics', has run, whatever the sign-in gate says.
 */
export function stripGitHubReturnFromAddress(): void {
  const hash = withoutGitHubReturn(window.location.hash);
  if (hash === null) return;
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}${hash}`);
}

/** The fragment without `github` and `code`, or null when it holds neither. A folder's page has no other use for a code. */
export function withoutGitHubReturn(hash: string): string | null {
  const params = fragment(hash);
  if (!params.has("github") && !params.has("code")) return null;
  params.delete("github");
  params.delete("code");
  const rest = params.toString();
  return rest ? `#${rest}` : "";
}

/** A flow that ran out, or whose code was exchanged already: the server says only 404. */
const GONE = "That connection to GitHub has run out, or was already used. Start again from the folder.";
const NOT_SYNCED = "This folder isn't synced with GitHub any more.";
const NOT_YOURS = "Only the folder's owner, or the person who connected it, can change how it syncs.";
const FLOW: IdTokenOptions = { notFound: GONE };
const MANAGING: IdTokenOptions = { notFound: NOT_SYNCED, forbidden: NOT_YOURS };

async function op<T>(body: Record<string, unknown>, words: IdTokenOptions): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new ApiError(SIGN_IN_AGAIN, 401);
  return postWithIdToken<T>("/github", body, token, words);
}

/**
 * The address of GitHub's sign-in, or with `install` its page for installing
 * the App on a repository, for this folder's flow; with no folder, for the
 * welcome page's own, which comes back to it.
 */
export function startConnect({ folderId, install = false }: { folderId?: string; install?: boolean }): Promise<{ url: string }> {
  return op({ op: "start", ...(folderId !== undefined ? { folderId } : {}), ...(install ? { install: true } : {}) }, {
    notFound: "GitHub sync isn't available for this folder.",
    forbidden: "Only the folder's owner can connect it to GitHub.",
  });
}

/** Back from GitHub: the code exchanged, once, for who the person is there and what they can push to. */
export function finishConnect(state: string, code: string): Promise<Verified> {
  return op({ op: "finish", state, code }, FLOW);
}

/** The same answer again, for a dialog that carries on with a flow already finished. */
export function verifiedRepos(state: string): Promise<Verified> {
  return op({ op: "verified", state }, FLOW);
}

/** What connecting, and its preview, are asked with: `newBranch` names the branch to start `branch` from when connecting is to make it. */
export interface ConnectChoice {
  state: string;
  repoId: number;
  branch: string;
  newBranch?: { from: string };
  mappings: MappingChoice[];
}

const chosen = ({ state, repoId, branch, newBranch, mappings }: ConnectChoice) => ({ state, repoId, branch, ...(newBranch ? { newBranch } : {}), mappings });

export function connect(choice: ConnectChoice): Promise<Connected> {
  return op({ op: "connect", ...chosen(choice) }, FLOW);
}

/** A repository's branches, its default first. `empty`: it has no commit yet. `incomplete`: it has more than these. */
export interface RepoBranches {
  branches: string[];
  defaultBranch: string;
  empty?: true;
  incomplete?: true;
}

export function repoBranches(choice: { state: string; repoId: number }): Promise<RepoBranches> {
  return op({ op: "branches", ...choice }, FLOW);
}

/** The folders a branch has, by path, less what sync never reads. */
export interface RepoFolders {
  folders: string[];
  incomplete?: true;
}

export function repoFolders(choice: { state: string; repoId: number; branch: string }): Promise<RepoFolders> {
  return op({ op: "folders", ...choice }, FLOW);
}

/** GitHub's own page for making a repository, filled in by the parameters it documents. */
export function newRepositoryUrl(web: string, { owner, name }: { owner?: string; name: string }): string {
  return `${web}/new?${new URLSearchParams({ ...(owner ? { owner } : {}), name, visibility: "private" })}`;
}

/** What a path holds, by what each comes into Bikeshed as, and what of the folder is the same there or goes, counted as the first passes after connecting would leave it. */
export interface PreviewCounts {
  markdown: number;
  markdownBundles: number;
  html: number;
  htmlBundles: number;
  folders: number;
  templates: number;
  designs: number;
  notSynced: number;
  /** Other files a loose page there may show, which come in only with a page that shows them. */
  ifShown: number;
  /** Other files no page may show. */
  leftAlone: number;
  /** Documents in the folder the path holds exactly as they are, which connecting adopts with no commit and no version. */
  matched: number;
  /** Documents in the folder the path holds nothing of, or not all of, which connecting sends. */
  sent: number;
}

/** One mapping as connecting would take it: what it brings in, the first five pages that won't sync, and connect's refusal of it, if any. */
export interface PreviewRow {
  folderId: string;
  path: string;
  counts: PreviewCounts;
  notSynced: { path: string; reason: string }[];
  refusal?: string;
}

/** What connecting these mappings would bring in, row by row, asked when Confirm opens; it writes nothing (functions/src/lib/github/connect.ts `previewMappings`). */
export function preview(choice: ConnectChoice): Promise<{ rows: PreviewRow[] }> {
  return op({ op: "preview", ...chosen(choice) }, FLOW);
}

/** Whether GitHub holds pushes to this branch, and making it when it is new, to rules, asked before connecting so Confirm can say so (functions/src/lib/github/connect.ts `branchRules`). */
export function branchRules(choice: { state: string; repoId: number; branch: string; newBranch?: true }): Promise<{ rules: boolean }> {
  return op({ op: "branch", ...choice }, FLOW);
}

/**
 * Where a mapping is on GitHub's website, a link to its path on the branch:
 * each segment encoded, the branch's too, so a `/` in either stays one.
 * `web` is the server's, GitHub's own site unless a test stands one in.
 */
export function onGitHubUrl(web: string, repoFullName: string, branch: string, path: string): string {
  return githubUrl(web, repoFullName, branch, path, "tree");
}

/** The pages of GitHub's website a path on a branch has that Bikeshed links: its tree and its file. */
export type GitHubForm = "tree" | "blob";

/** `{web}/{repo}/{form}/{branch}/{path}`, each segment encoded, the branch's slashes kept; an empty path leaves it off. */
export function githubUrl(web: string, repoFullName: string, branch: string, path: string, form: GitHubForm): string {
  const parts = (s: string) => s.split("/").filter((p) => p !== "").map(encodeURIComponent).join("/");
  return `${webOf(web)}/${parts(repoFullName)}/${form}/${parts(branch)}${path.replace(/^\/+|\/+$/g, "") === "" ? "" : `/${parts(path)}`}`;
}

/**
 * Where a folder is in its repository: its root's path and the names of the folders beneath the root down to it (a folder's name is
 * its directory's). Null outside a tree, and where the person's list lacks the root or a folder between, since a path guessed is a
 * link to nothing.
 */
export function folderRepoPath(folder: FolderMeta, folders: readonly FolderMeta[]): string | null {
  const rootId = folder.sync?.root;
  if (!filled(rootId)) return null;
  const root = folders.find((f) => f.folderId === rootId);
  const marker = syncRootOf(root);
  if (!root || !marker) return null;
  const names: string[] = [];
  let at: FolderMeta | undefined = folder;
  for (let hops = 0; at && at.folderId !== root.folderId; hops++) {
    if (hops > 64 || at.sync?.root !== rootId || !at.parentId) return null;
    names.unshift(at.name);
    const up: string = at.parentId;
    at = folders.find((f) => f.folderId === up);
  }
  if (!at) return null;
  return [marker.path ?? "", ...names].filter((p) => p !== "").join("/");
}

const PAGE_FILE = /\.(md|markdown|html|htm)$/i;

/**
 * Where GitHub has a document now, by its status's `there`, whatever its reason: the server writes one only where it knows, for a
 * reason that says so or a hold whose record keeps GitHub's place (functions/src/lib/github/outbound.ts `THERE_REASONS`), and
 * deletes it with the hold (ruling 5a-R57). Undefined for a status that doesn't say, one written before the server said it among
 * them, which keeps the words and the link it always had until the next pass writes it again.
 */
export function gitHubHas(sync: Pick<DocSync, "there">): string[] | undefined {
  if (!Array.isArray(sync.there)) return undefined;
  return sync.there.filter((p): p is string => typeof p === "string" && p !== "");
}

/** A path at a document's own place on GitHub: the place itself, or a file inside it, never one that only starts the same. */
const atOrIn = (path: string, place: string) => path === place || path.startsWith(`${place}/`);

/**
 * A document whose own place is a directory rather than a page: what GitHub holds of it are files inside that place. Its status says
 * so (`shape`), a template or a design named `notes.md` included; a status written before it did is read by its path's name, as a
 * page when it ends like one.
 */
export function isDirectory(sync: Pick<DocSync, "shape" | "path">): boolean {
  if (sync.shape === "directory" || sync.shape === "file") return sync.shape === "directory";
  return filled(sync.path) && !PAGE_FILE.test(sync.path);
}

/**
 * Where GitHub has a document now, by the rule that decides its words (app/src/workspace/sync.ts `itemWords`), which is the one
 * the server keeps whole when it cuts `there` (functions/src/lib/github/send.ts `decidingPath`): its own place, `path`, while
 * GitHub holds anything at it or inside it, whatever sorts before it; else where GitHub moved it. For a page that is the first of
 * `there`. For a directory document (`isDirectory`) it is its directory, never a file in it: the entry of `there` that another
 * entry lies inside, which only GitHub's place for the document can be, since every other entry is a file. A status with no such
 * entry, one naming only files there as one written in the pass that sees a move on both sides does (ruling R87), or naming one
 * path alone, which could be the directory or a file in it, doesn't say where the directory is: false, and its links go to the
 * mapping's folder. Null when GitHub holds none of it, and undefined for a status that doesn't say (`gitHubHas`).
 */
export function placeOnGitHub(sync: Pick<DocSync, "there" | "path" | "shape">): string | false | null | undefined {
  const has = gitHubHas(sync);
  if (has === undefined) return undefined;
  if (has.length === 0) return null;
  const own = sync.path;
  if (own && has.some((p) => atOrIn(p, own))) return own;
  if (isDirectory(sync)) return has.find((d) => has.some((p) => p.startsWith(`${d}/`))) ?? false;
  return has[0];
}

/**
 * The reasons whose status, saying nothing of `there`, means GitHub holds nothing at the document's own path: removed there, moved
 * there by somebody the pass may not follow or to a place it couldn't move it to here, and withheld from a public repository,
 * whose files the send takes off the branch. Its own path is then a page GitHub would 404. The server says `there` for every move
 * it holds, so the two moves are read here only from a status written before it did.
 */
const GONE_FROM_PATH: ReadonlySet<ItemReason> = new Set<ItemReason>(["removed-on-github", "moved-on-github", "move-refused-on-github", "public-repo"]);

/** Reached GitHub, and still at its own path there as far as its status says: sent, and no reason that says it went. */
const atOwnPath = (sync: Pick<DocSync, "reason" | "path" | "sent">): sync is typeof sync & { path: string } =>
  sync.sent === true && filled(sync.path) && !(sync.reason !== undefined && GONE_FROM_PATH.has(sync.reason));

/**
 * The paths GitHub holds of a document now, by its status: what `there` names, for a status that says (`gitHubHas`), else its own
 * path once it has reached GitHub, unless its reason says GitHub holds nothing there. None for a document never sent.
 */
export function heldOnGitHub(sync: Pick<DocSync, "reason" | "there" | "path" | "sent"> | undefined): string[] {
  if (!sync) return [];
  return gitHubHas(sync) ?? (atOwnPath(sync) ? [sync.path] : []);
}

/**
 * A synced document's page on GitHub, once it has reached there and where it can be found: where its status says GitHub holds it
 * now (`placeOnGitHub`, none when it holds no file of it, and the mapping's folder for a directory document GitHub moved to a place
 * its status doesn't name), otherwise its path once sent, unless its reason says GitHub holds nothing there. One page, from which
 * GitHub's own Edit and History are a click away (ADR 0057). Null when the person's list lacks the root, whose marker names the
 * repository.
 */
export function docOnGitHub(
  doc: Pick<DocMeta, "sync">,
  folders: readonly FolderMeta[],
  web: string,
): { view: string } | null {
  const sync = doc.sync;
  if (!sync || !filled(sync.root) || !filled(sync.conn)) return null;
  const place = placeOnGitHub(sync);
  if (place === null) return null;
  if (place === undefined && !atOwnPath(sync)) return null;
  const marker = syncRootOf(folders.find((f) => f.folderId === sync.root));
  if (!marker || !filled(marker.repo) || !filled(marker.branch)) return null;
  const url = (path: string, form: GitHubForm) => githubUrl(web, marker.repo!, marker.branch!, path, form);
  // Somewhere GitHub moved it that its status doesn't name: the mapping's folder, which holds it, the repository's root included.
  if (place === false) return { view: url(marker.path ?? "", "tree") };
  const path = place ?? sync.path;
  if (!filled(path)) return null;
  return { view: url(path, "blob") };
}

/**
 * A synced folder's own page on GitHub, `tree` at its path (`folderRepoPath`), named by that path, or at the repository's root by
 * the repository. Only where GitHub holds something at or beneath the path, as the person's list shows it: a document of the same
 * mapping that GitHub holds a file of there (`heldOnGitHub`), by the rule a document's own Open on GitHub ↗ follows. Git keeps no
 * empty directory, so a folder just made, one none of whose documents has reached GitHub, a root before its first send, and a
 * folder renamed or moved here that no pass has sent yet, whose documents still name where GitHub has them, get none. Null too
 * where the list lacks the root or a folder between, since a path guessed is a link to nothing.
 */
export function folderOnGitHub(
  folder: FolderMeta,
  folders: readonly FolderMeta[],
  docs: readonly Pick<DocMeta, "sync">[],
  web: string,
): { href: string; name: string } | null {
  const path = folderRepoPath(folder, folders);
  if (path === null) return null;
  const marker = syncRootOf(folders.find((f) => f.folderId === folder.sync?.root));
  if (!marker || !filled(marker.repo) || !filled(marker.branch)) return null;
  const beneath = (p: string) => path === "" || atOrIn(p, path);
  if (!docs.some((d) => d.sync?.root === marker.root && d.sync.conn === marker.conn && heldOnGitHub(d.sync).some(beneath))) return null;
  return { href: githubUrl(web, marker.repo, marker.branch, path, "tree"), name: `Open on GitHub: ${path || marker.repo}` };
}

/** A repository's `owner/name` as a path on GitHub's website, each part encoded. */
const repoPath = (repoFullName: string) => repoFullName.split("/").filter((p) => p !== "").map(encodeURIComponent).join("/");

/** Where a commit is on GitHub's website, `{web}/{repo}/commit/{sha}`, each part of the repository encoded. */
export function commitUrl(web: string, repoFullName: string, sha: string): string {
  return `${webOf(web)}/${repoPath(repoFullName)}/commit/${encodeURIComponent(sha)}`;
}

/** Where a conflict's pull request is on GitHub's website, `{web}/{repo}/pull/{n}`: `web` is the server's, as for every link to GitHub. */
export function pullUrl(web: string, repoFullName: string, n: number): string {
  return `${webOf(web)}/${repoPath(repoFullName)}/pull/${encodeURIComponent(String(n))}`;
}

/**
 * Opening a synced document asks for a pass over its connection, so what
 * GitHub changed since is there by the time the person looks again. Fire and
 * forget: the answer is 204 or a bare 404 and either way nothing is shown, and
 * a failure is the person's no concern. Only a document that carries a marker
 * is ever asked about (functions/src/lib/github/mappings.ts `nudge`).
 */
export async function nudge(docId: string): Promise<void> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) await postWithIdToken<unknown>("/github", { op: "nudge", docId }, token, {});
  } catch {
    /* nothing to say: a 204 has no body to read, and a refusal changes nothing on screen */
  }
}

/** The most hrefs one request asks about, and the longest, as the server takes them (functions/src/lib/github/links.ts). */
export const LINKS_PER_REQUEST = 200;
export const HREF_MAX = 2048;

/**
 * Where each of a synced page's relative links goes for the account on
 * screen (functions/src/lib/github/links.ts `linkTargets`): another
 * document's page in the app, `/d/…`, or the file on GitHub. Only an answer
 * for an href asked about, and only an address `followable` accepts, is kept,
 * on an object with no prototype, so an href named `constructor` or
 * `__proto__` is held as any other and nothing is inherited. Nothing is asked
 * with no token or no href; a refusal or a failure rejects.
 */
export async function syncedLinks(docId: string, entry: string, hrefs: string[]): Promise<Record<string, string>> {
  const kept = Object.create(null) as Record<string, string>;
  const token = await auth.currentUser?.getIdToken();
  if (!token || hrefs.length === 0) return kept;
  const answer = await postWithIdToken<{ links?: unknown }>("/github", { op: "links", docId, entry, hrefs }, token, {});
  const links = answer?.links;
  if (!links || typeof links !== "object" || Array.isArray(links)) return kept;
  for (const href of hrefs) {
    if (!Object.hasOwn(links, href)) continue;
    const to = (links as Record<string, unknown>)[href];
    if (typeof to === "string" && followable(to) !== null) kept[href] = to;
  }
  return kept;
}

export function connectionStatus(folderId: string): Promise<ConnectionStatus> {
  return op({ op: "status", folderId }, MANAGING);
}

export function pauseMapping(folderId: string): Promise<{ state: SyncState; reason?: string }> {
  return op({ op: "pause", folderId }, MANAGING);
}

/** Refused, in words, for a pause the system made: that one is Sync now's, once its cause is put right. */
export function resumeMapping(folderId: string): Promise<{ state: SyncState; reason?: string }> {
  return op({ op: "resume", folderId }, MANAGING);
}

export function removeMapping(folderId: string): Promise<{ state: SyncState; reason?: string }> {
  return op({ op: "remove", folderId }, MANAGING);
}

/** One more walk of a connected folder, or for a paused one, a pass that checks its pause again. */
export function syncNow(folderId: string): Promise<{ state: SyncState; reason?: string }> {
  return op({ op: "syncNow", folderId }, MANAGING);
}

/** Put them in the Trash: ends a `deletes` pause, and the next pass trashes what GitHub removed, up to the count it saw. */
export function applyDeletes(folderId: string): Promise<{ state: SyncState; reason?: string }> {
  return op({ op: "applyDeletes", folderId }, MANAGING);
}

/** Put them back on GitHub: ends a `deletes` or `path-gone` pause, and the next pass sends what GitHub removed again. */
export function putBack(folderId: string): Promise<{ state: SyncState; reason?: string }> {
  return op({ op: "putBack", folderId }, MANAGING);
}

/**
 * Put it back on GitHub, for one document GitHub removed whole and that changed here since: the next pass sends it again from its
 * current version. For whoever may edit it; a 409 carries a code `putBackRefused` words (app/src/workspace/sync.ts).
 */
export function putBackDoc(docId: string): Promise<{ asked: true }> {
  return op({ op: "putBackDoc", docId }, { notFound: NOT_SYNCED, forbidden: "Only someone who can edit this document can put it back on GitHub." });
}

/** Every mapping of this connection that the caller manages, and nobody else's. */
export function disconnect(folderId: string): Promise<{ mappings: { folderId: string; state: string }[] }> {
  return op({ op: "disconnect", folderId }, MANAGING);
}

/**
 * Leave for GitHub. The address is the server's, which may name the
 * emulator's stand-in rather than github.com, so only its kind is checked:
 * a web page, never a script.
 */
export function goToGitHub(url: string): void {
  window.location.assign(webPage(url));
}

function webPage(url: string): string {
  const protocol = new URL(url).protocol;
  if (protocol !== "https:" && protocol !== "http:") throw new Error("That isn't an address on the web.");
  return url;
}

/**
 * A new tab for GitHub, opened in the click itself, since a browser refuses
 * one opened once an answer has come back, and sent there when the address
 * is known. False when the browser allowed no tab: the caller leaves this
 * page for GitHub instead. GitHub's page is given no hold on this one.
 */
export function tabForGitHub(): { go: (url: string) => boolean; close: () => void } {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  return {
    go: (url) => {
      const to = webPage(url);
      if (!tab || tab.closed) return false;
      tab.location.replace(to);
      return true;
    },
    close: () => tab?.close(),
  };
}

const filled = (v: unknown): v is string => typeof v === "string" && v !== "";

/** The marker of the mapping this folder is the root of, or null: only the root carries `isRoot`, naming itself. */
export function syncRootOf(folder: Pick<FolderMeta, "folderId" | "sync"> | null | undefined): SyncMarker | null {
  const sync = folder?.sync;
  return sync && filled(sync.conn) && sync.isRoot === true && sync.root === folder.folderId ? sync : null;
}

/** Beneath a synced folder: its marker names another folder as the root. */
export function insideSyncedTree(folder: Pick<FolderMeta, "folderId" | "sync">): boolean {
  return filled(folder.sync?.root) && filled(folder.sync?.conn) && syncRootOf(folder) === null;
}
