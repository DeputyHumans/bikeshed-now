// SPDX-License-Identifier: Apache-2.0
// The stack's fake GitHub (--github-fake): GitHub's sign-in and install pages, the REST routes the github function calls, per-case scenarios, the App's generated configuration, and the client a spec drives it with (SPEC §12, §27).

/**
 * WHY. Connecting a folder to GitHub is a round trip through GitHub's own
 * pages and a handful of REST calls, as the person and as the App
 * (functions/src/lib/github/client.ts). No stack may reach github.com (the
 * egress guard refuses it), so a stack built with `--github-fake` runs this
 * stand-in in its aux process (lib/stackaux.mjs) on the block role
 * `githubFake` (spare6), and the functions are pointed at it through
 * BIKESHED_GITHUB_API_BASE and BIKESHED_GITHUB_WEB_BASE, which the product
 * honours only under the Functions emulator.
 *
 * WHAT IT SERVES, on its own port (the origin is both bases):
 *
 *   GET  /login/oauth/authorize?client_id&state    GitHub's sign-in
 *   GET  /apps/<slug>/installations/new[?state]    the App's install page,
 *        also as GitHub's own page for the App reaches it, with no state
 *        Each 302s to the stack's `<hosting>/github/callback?code=<fresh
 *        code>&state=<state>`, the App's registered callback (the install
 *        page sends what the scenario's `installReturn` says, INSTALL_RETURNS,
 *        and the state only when it was given one): the product
 *        sends no redirect_uri (ruling P1), so the fake is configured with
 *        it. The code is the GitHub account signed in IN THIS BROWSER: the
 *        cookie GITHUB_FAKE_COOKIE names a scenario (signIn below), as
 *        GitHub's own session cookie names a person. A browser with no such
 *        cookie gets GitHub's "sign in" page instead (200), and goes no
 *        further, as a person who never signs in.
 *   GET  /new?owner&name&visibility                GitHub's page for a new
 *        repository: 200, showing what it was filled in with. Nothing is
 *        made; a case makes the repository with the control route below
 *   POST /login/oauth/access_token                 a known code, once, for
 *        {access_token}; anything else {error}, 200 as GitHub answers it
 *   POST /app/installations/{id}/access_tokens     the App's RS256 JWT is
 *        verified against the generated public key (iss, iat, exp); every
 *        repository_ids entry must be the installation's (else 422)
 *   GET  /user, /user/installations, /user/installations/{id}/repositories
 *        as the person (the token the code bought)
 *   GET  /repositories/{id}                        as the App, for the
 *        repositories its installation token names, and under either
 *        /repositories/{id}/… or /repos/{o}/{r}/…, as GitHub serves both:
 *   GET  branches/{b} (with commit.sha, commit.commit.tree.sha and the
 *        branch's `protected` flag), rules/branches/{b} (the rules that
 *        apply, or would to a branch of that name: [] unless a case set
 *        some), branches (by name, paged, none for an empty repository),
 *        git/trees/{sha}[?recursive=1]
 *        (truncated honoured; a directory entry for every directory, made
 *        up where the tree holds only files, and each directory served by
 *        the sha its entry names, from that directory down, as GitHub
 *        serves every tree it names; every blob with its `size`, its
 *        bytes' length where the fake holds them), commits?sha=&per_page=
 *        (newest first, along first parents)
 *   GET  git/commits/{sha}                         {sha, tree: {sha}, parents,
 *        message}; 404 for a sha that is no commit of the repository
 *   GET  git/blobs/{sha}                           with Accept
 *        application/vnd.github.raw+json, the bytes themselves; without
 *        it, {sha, size, encoding: "base64", content}; 404 for a sha whose
 *        bytes the fake doesn't hold (a scenario's own files have none)
 *   GET  compare/{base}...{head}                   each a sha or a branch:
 *        {status, ahead_by, behind_by, total_commits, merge_base_commit,
 *        commits, files}, `status` identical, ahead (head descends from
 *        base), behind or diverged, and `files` what changed from the
 *        merge base to head, by name, at most 300 of them, each
 *        {sha, filename, status: added | removed | modified | renamed,
 *        previous_filename?}. A path that left and another that arrived
 *        with the same blob is `renamed`, as git finds an exact rename, and
 *        so is a rename a case's push declared, edited or not, which
 *        stands in for GitHub's own finding by likeness; declarations along
 *        the way chain (a→b, then b→c, is a→c). 404 for a ref it doesn't
 *        know, or two commits with no common ancestor
 *   POST git/blobs {content, encoding}             201 {sha}, the git name
 *        of the bytes in the repository's format: sha1, or sha256 for one
 *        made with `objectFormat: "sha256"`, over "blob <length>\0" + bytes
 *   POST git/trees {base_tree?, tree: [{path, mode, type, sha | content}]}
 *        201 {sha}; `sha: null` deletes, and a path that isn't there is 422;
 *        `sha` and `content` together are 422, and so is a sha the
 *        repository doesn't hold
 *   POST git/commits {message, tree, parents, author?, committer?}
 *        201 {sha}; whether an author or a committer was sent is recorded;
 *        each one a commit of its own, as GitHub dates every commit it
 *        makes, so the same tree, parents and message asked again is
 *        another commit
 *   PATCH git/refs/heads/{b} {sha, force}          200, the branch moved;
 *        422 for a commit that does not descend from the head (force off),
 *        or while the case has the branch refusing updates, and the head
 *        stays
 *   POST statuses/{sha} {state, description?, context?, target_url?}
 *        201, the commit status kept for the case to read back; 422 for a
 *        sha that is no commit of the repository, a state GitHub doesn't
 *        know, or a description over 140 characters, as GitHub refuses each
 *   POST git/refs {ref: refs/heads/<b>, sha}      201, the branch made at a
 *        commit; 422 when the name is taken ("Reference already exists") or
 *        the sha is no commit of the repository
 *   PUT  contents/{path} {message, content, branch?}  201, the file added by
 *        a commit on the branch, the default one when none is named; 422
 *        for a path already there. The only write an empty repository takes
 *   DELETE git/refs/heads/{b}                      204; 422 when the branch
 *        is gone. An open pull request whose head it was is closed, unmerged
 *   GET  pulls?state=&base=&head=owner:branch&per_page=&page=
 *        open (the default), closed or all; each {number, state, title, body,
 *        merged_at, closed_at, head: {ref, sha}, base: {ref}, html_url,
 *        labels}, `closed_at` when it last closed, null while open; paged
 *        with a Link header. GET pulls/{n} adds `merged`
 *   GET  pulls/{n}/files?per_page=&page=           the pull request's own
 *        diff, paged: each {sha, filename, status, previous_filename?},
 *        its head against its merge base with the base branch (every
 *        parent walked), the one kept at its merge once merged
 *   POST pulls {title, head, base, body}           201; 422 for a branch it
 *        does not know, when a pull request is open for that head, or "No
 *        commits between" when the head holds no commit the base doesn't
 *   PATCH pulls/{n} {state, title?, body?, base?}  200; a merged one is not
 *        reopened (422); `base` retargets an open one onto a branch the
 *        repository has, 422 for a branch it doesn't or a closed one
 *   POST issues/{n}/labels {labels}, issues/{n}/comments {body},
 *        pulls/{n}/requested_reviewers {reviewers}  200, 201, 201; the last
 *        is 422 for a login that is not the scenario's user or an account of
 *        its installations, as GitHub refuses a reviewer who is no collaborator
 *   anything else 404 {message: "Not Found"}
 *
 * SCENARIOS. The fake holds nothing until a case gives it a scenario: a
 * GitHub user, their installations and each installation's repositories with
 * branches and trees (githubScenario builds one with random ids). Every id
 * is unique across the scenarios on the stack, so the specs sharing a stack
 * never see each other's repositories; a request is attributed to the
 * scenario its cookie, code or token belongs to, and kept in that scenario's
 * log. The control routes live on the aux process's control port (the block
 * role `gate`), never on the fake's own, so the fake's surface is GitHub's:
 *
 *   POST   /github-fake/scenarios          {user, installations[, installReturn]}
 *          → {sid}
 *   GET    /github-fake/scenarios/<sid>    {sid, user, counts, requests}
 *   DELETE /github-fake/scenarios/<sid>    forget it (a case's finally)
 *   POST   /github-fake/scenarios/<sid>/installations/<id>/repositories
 *          {repository} → {id}: the person lets the App use one more
 *          repository on GitHub. `empty: true` on a repository, here or in
 *          a scenario, with no branches, is one with no commit yet: it lists
 *          no branches, and git/… and commits answer 409 until its first
 *          commit, which PUT contents makes
 *   GET    /github-fake/stray              requests no scenario owns
 *   GET    /github-fake/scenarios/<sid>/repos/<id>/history?branch=<b>
 *          {branch, head, commits, blobs}: every commit on the branch,
 *          newest first along first parents, each {sha, message, tree,
 *          parents, by, authorSent, committerSent, files: {path: sha},
 *          changed: {path: sha | null} or null for a root, renames: {from:
 *          to} or null}, and the bytes (base64) of every blob the
 *          repository holds
 *   POST   /github-fake/scenarios/<sid>/repos/<id>/push
 *          {branch, files: {path: base64 | null}, renames: {from: to},
 *          message} → {commit, tree}: a change made on GitHub, as a
 *          person's push makes it, a new commit on the head that the branch
 *          moves to, whatever it refuses. Each rename moves a file the head
 *          holds to a path it doesn't, its bytes with it, before `files`
 *          are applied, so a file both renamed and given bytes is a rename
 *          with an edit; compare says each declared one is `renamed`.
 *          With `seed: true` it is the branch's first push, seeding the
 *          scenario's tree with bytes: refused (400) once the head is no
 *          longer the root commit the scenario named, and its message
 *          "Seed the repository" unless one is given
 *   DELETE /github-fake/scenarios/<sid>/repos/<id>/branches/<name>
 *          → {branch, head}: the branch deleted on GitHub; its commits
 *          stay, so compare between their shas still answers, and its name
 *          answers 404 everywhere
 *   GET    /github-fake/scenarios/<sid>/repos/<id>/pulls
 *          {pulls: [{number, state, merged, closedAt, title, body, head, base,
 *          sha, labels, comments, reviewers, html_url}]}: every pull request,
 *          oldest first, with what was added to it, `closedAt` the
 *          `closed_at` GitHub serves for it, so a case delivers its close's
 *          event with the time GitHub would
 *   POST   /github-fake/scenarios/<sid>/repos/<id>/pulls/<n>/merge
 *          {method: merge | squash | rebase, files?: {path: base64 | null}}
 *          → {commit}: someone merges it on GitHub. The base branch's new
 *          head is a two-parent commit for `merge`, a one-parent commit on
 *          the base head for the others, its tree the base's with the
 *          branch's changes since it left the base (three-way: a path
 *          changed on one side only takes that side's; where both changed it
 *          `files` gives the resolution, else it is refused, 409; a
 *          resolution for a path in no conflict is refused too, 400, as the
 *          unit fake refuses it, since GitHub resolves only what conflicts).
 *          The pull request is closed and merged
 *   POST   /github-fake/scenarios/<sid>/repos/<id>/pulls/<n>/close
 *          → {ok}: someone closes it on GitHub, unmerged
 *   POST   /github-fake/scenarios/<sid>/repos/<id>/pulls/<n>/update
 *          {files?: {path: base64 | null}} → {commit}: someone presses
 *          Update branch: the base merged into the pull request's branch, a
 *          commit of two parents, the branch's head then the base's, three
 *          ways as a merge is (409 where both changed a path and `files`
 *          gives no resolution, 400 for a resolution of a path in no
 *          conflict)
 *   PUT    /github-fake/scenarios/<sid>/repos/<id>/protection
 *          {branch, refuse?, flag?, rules?} → {branch, refuse, flag, rules}:
 *          `refuse` makes PATCH git/refs refuse with 422 and keep the head,
 *          `flag` is the branch's `protected`, `rules` what rules/branches
 *          lists; each given field is set, the rest kept
 *   GET    /github-fake/scenarios/<sid>/repos/<id>/statuses
 *          {statuses: {sha: [{state, description, context, target_url}]}}:
 *          every commit status GitHub took, per commit, oldest first,
 *          `target_url` null when none was sent
 *
 * `counts` are {authorized, exchanged, refusedExchanges, redirectUris,
 * installationTokens, badJwts}; `requests` the last REQUESTS_KEPT rows
 * {t, method, path, as, status, ua[, repositoryIds, permissions]}, never a
 * code, a token, a cookie or a body.
 *
 * COMMITS. Each branch head a scenario names is a root commit, "Initial
 * commit", with the scenario's tree (its blobs have random shas and no
 * bytes). Every commit made since is kept with its tree, and every blob
 * with its bytes, so a case reads what each commit changed, its message and
 * whether it was sent an author. Tree and commit shas are the fake's own
 * hashes, not git's; only a blob's is git's.
 *
 * CONFIGURATION (githubFakeConfig): an RSA key pair made at stack start (the
 * private half PKCS#1 PEM, for the functions; the public half for the fake),
 * an App id, client id, client secret, slug and webhook secret, all random.
 * The functions get the secrets in the stack tree's functions/.secret.local
 * and the rest in its .env.local (lib/patch.mjs writeFunctionsEnv); the fake
 * reads `<tree>/.e2e/github-fake.json` (mode 0600), which holds no private
 * key. Nothing of it is ever written to the repository, stack.json or
 * target.json.
 */

import { createHash, createPublicKey, generateKeyPairSync, randomBytes, randomInt, verify as cryptoVerify } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { assertPath } from "./paths.mjs";

/** The capability a stack built with --github-fake advertises once readiness proved the github function holds its App. */
export const GITHUB_FAKE = "github-fake";
/** The block role the fake listens on, and the spare it takes over. */
export const GITHUB_FAKE_ROLE = "githubFake";
export const GITHUB_FAKE_SPARE = "spare6";
/** Where startStack writes the fake's configuration in a stack's tree. */
export const GITHUB_FAKE_CONFIG_IN_TREE = ".e2e/github-fake.json";
/** The cookie that says which scenario's GitHub account is signed in, in one browser. */
export const GITHUB_FAKE_COOKIE = "bshd_e2e_github";
/** The control routes' prefix on the aux control port. */
export const GITHUB_FAKE_CONTROL = "/github-fake";
/** What a stack's flag says by default: only the stack's superadmins may use sync. */
export const GITHUB_FAKE_SYNC = "superadmins";
/** The flags a stack may be built with (--github-sync): the default, and sync open to every folder owner. Never off: a stack with the fake is for using sync. */
export const GITHUB_FAKE_SYNCS = Object.freeze(["superadmins", "everyone"]);
/** A code lives ten minutes, as GitHub's does; an installation token an hour. */
export const CODE_LIFE_MS = 10 * 60 * 1000;
export const TOKEN_LIFE_MS = 60 * 60 * 1000;
/** Rows kept per scenario, and of stray requests. */
export const REQUESTS_KEPT = 500;
const BODY_MAX = 256 * 1024;
/** A Git Data write or a push carries files as base64, a third larger: the product sends a file of up to 40 MB, about 54 MB of body, and a scenario's push may carry one of up to 100 MB, about 134 MB. */
export const GIT_BODY_MAX = 140 * 1024 * 1024;
/** The most commits a history answers, and a commits listing pages through. */
export const HISTORY_MAX = 500;
/** The message of the root commit each branch head a scenario names is. */
export const ROOT_MESSAGE = "Initial commit";
/** A seed's message, when the case gives none. */
export const SEED_MESSAGE = "Seed the repository";
/** The most files a compare lists, as GitHub's does; the product reads a listing this long as possibly cut. */
export const COMPARE_FILES_MAX = 300;
/** The most commits a compare lists, as GitHub's does. */
export const COMPARE_COMMITS_MAX = 250;
/** The media type that asks GitHub for a blob's bytes themselves. */
export const RAW_MEDIA_TYPE = "application/vnd.github.raw+json";
const SECRETS = ["GITHUB_APP_PRIVATE_KEY", "GITHUB_WEBHOOK_SECRET", "GITHUB_CLIENT_SECRET"];

const hex = (n) => randomBytes(n).toString("hex");
const sha40 = () => hex(20);
/** A GitHub-sized id, random, so two scenarios on one stack never share one. */
export const fakeId = () => randomInt(100_000_000, 2_000_000_000);

function fakeError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

/**
 * How a repository names its objects: SHA-1, git's default, unless the
 * scenario made it with `objectFormat: "sha256"`, as GitHub lets a person
 * choose. Every name the fake makes for it is in that format.
 */
const formatOf = (repo) => (repo?.objectFormat === "sha256" ? "sha256" : "sha1");

/**
 * Git's name for a blob: the format's hash over "blob <byte length>\0" and
 * the bytes, in lower-case hex. Written out here, not imported from the
 * product, so the fake and the code under test cannot be wrong together.
 */
export function gitBlobSha(bytes, format = "sha1") {
  const b = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  return createHash(format).update(`blob ${b.length}\0`).update(b).digest("hex");
}

const byPath = (x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0);

/**
 * A tree's listing as GitHub gives one: every entry it holds, and a
 * directory entry (mode 040000) for each directory above a file that has
 * none, its sha standing for what is under it, by paths from it, as git
 * names a tree by what it holds: a folder and its only folder never share
 * one, and two folders holding the same files do. So a directory goes with
 * its last file.
 */
export function withDirs(entries, format = "sha1") {
  const have = new Set(entries.map((e) => e.path));
  const dirs = new Map();
  for (const e of entries) {
    if (e.type === "tree") continue;
    const parts = e.path.split("/");
    for (let i = 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join("/");
      if (!have.has(d)) dirs.set(d, [...(dirs.get(d) ?? []), `${parts.slice(i).join("/")} ${e.sha}`]);
    }
  }
  const made = [...dirs].map(([path, under]) => ({ path, mode: "040000", type: "tree", sha: createHash(format).update(`dir\n${under.join("\n")}`).digest("hex") }));
  return [...entries, ...made].sort(byPath);
}

/** A tree's files, by path: what is not a directory. */
const filesOf = (tree) => Object.fromEntries((tree?.tree ?? []).filter((e) => e.type !== "tree").map((e) => [e.path, e.sha]));

const treeSha = (entries, format) => createHash(format).update(`tree\n${entries.map((e) => `${e.mode} ${e.path} ${e.sha}`).join("\n")}`).digest("hex");
const commitSha = (tree, parents, message, stamp, format) => createHash(format).update(`commit\n${tree}\n${parents.join(",")}\n${message}${stamp === undefined ? "" : `\n${stamp}`}`).digest("hex");

// --- Configuration ------------------------------------------------------------------

/**
 * A fresh App for one stack: {fake, env, secrets}. `fake` is what the fake
 * reads (no private key), `env` the functions' BIKESHED_GITHUB_* values (the
 * flag `sync`, superadmins unless --github-sync says everyone, the App's id,
 * client id and slug, both bases at the fake), `secrets` the three the github
 * function binds.
 */
export function githubFakeConfig({ hostingPort, fakePort, sync = GITHUB_FAKE_SYNC }) {
  for (const [k, v] of Object.entries({ hostingPort, fakePort })) if (!Number.isInteger(v) || v < 1 || v > 65535) throw new TypeError(`githubFakeConfig: ${k} is a port, got ${JSON.stringify(v)}`);
  if (!GITHUB_FAKE_SYNCS.includes(sync)) throw new TypeError(`githubFakeConfig: the flag is superadmins or everyone, got ${JSON.stringify(sync)}`);
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs1", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const appId = String(randomInt(100_000, 9_999_999));
  const clientId = `e2e-client-${hex(8)}`;
  const clientSecret = hex(20);
  const webhookSecret = hex(20);
  const slug = `bikeshed-e2e-${hex(3)}`;
  const base = `http://127.0.0.1:${fakePort}`;
  return {
    fake: { appId, clientId, clientSecret, slug, callbackUrl: `http://127.0.0.1:${hostingPort}/github/callback`, publicKey, webhookSecret },
    env: {
      BIKESHED_GITHUB_SYNC: sync,
      BIKESHED_GITHUB_APP_ID: appId,
      BIKESHED_GITHUB_CLIENT_ID: clientId,
      BIKESHED_GITHUB_APP_SLUG: slug,
      BIKESHED_GITHUB_API_BASE: base,
      BIKESHED_GITHUB_WEB_BASE: base,
    },
    secrets: { GITHUB_APP_PRIVATE_KEY: privateKey, GITHUB_WEBHOOK_SECRET: webhookSecret, GITHUB_CLIENT_SECRET: clientSecret },
  };
}

/** Write the fake's half into a stack's tree (mode 0600) and return its path. */
export function writeGithubFakeConfig(treeDir, fake) {
  const file = join(assertPath(treeDir, "treeDir"), GITHUB_FAKE_CONFIG_IN_TREE);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(checkConfig(fake), null, 2)}\n`, { mode: 0o600 });
  return file;
}

/** Read and check a configuration file the stack wrote. */
export function readGithubFakeConfig(file) {
  return checkConfig(JSON.parse(readFileSync(assertPath(file, "github fake config"), "utf8")));
}

function checkConfig(c) {
  const str = (k) => {
    if (typeof c?.[k] !== "string" || c[k] === "") throw new TypeError(`github fake config: ${k} is a non-empty string`);
  };
  for (const k of ["appId", "clientId", "clientSecret", "slug", "callbackUrl", "publicKey", "webhookSecret"]) str(k);
  if (!/^http:\/\/127\.0\.0\.1:\d+\/github\/callback$/.test(c.callbackUrl)) throw new TypeError(`github fake config: callbackUrl is the stack's <hosting>/github/callback, got ${JSON.stringify(c.callbackUrl)}`);
  if ("privateKey" in c || /PRIVATE/.test(c.publicKey)) throw new TypeError("github fake config: the fake holds the public key only");
  createPublicKey(c.publicKey);
  return c;
}

/** The secret keys the github function binds, in order (functions/src/config.ts). */
export const GITHUB_SECRETS = Object.freeze([...SECRETS]);

// --- Scenarios ----------------------------------------------------------------------

/**
 * A scenario, ready to POST: one GitHub user, one installation on the first
 * repository's owner, and its repositories. Each repository is
 * `{fullName, visibility = "private", push = true, archived = false,
 * defaultBranch = "main", files = [], truncated = false}`: `files` are the
 * blob paths on the default branch, every folder above each one a tree
 * entry; `empty: true` is one with no commit yet. With no repositories the
 * App is installed on `owner` and may use none of its repositories. `all`
 * is an installation on every repository of its account. `installReturn` is
 * what the App's install page sends back (INSTALL_RETURNS). Every id and sha
 * is random.
 */
export function githubScenario({ login, userId = fakeId(), repos = [], owner = null, all = false, installReturn = undefined } = {}) {
  if (typeof login !== "string" || !/^[A-Za-z0-9-]{1,39}$/.test(login)) throw new TypeError(`githubScenario: login is a GitHub login, got ${JSON.stringify(login)}`);
  if (!Array.isArray(repos) || (repos.length === 0 && !owner)) throw new TypeError("githubScenario: repos is a non-empty list, or owner names the account");
  const installationId = fakeId();
  const repositories = repos.map(fakeRepository);
  return {
    user: { id: userId, login },
    installations: [{ id: installationId, account: { login: owner ?? repositories[0].owner.login }, repository_selection: all ? "all" : "selected", repositories }],
    ...(installReturn === undefined ? {} : { installReturn }),
  };
}

/** One repository of a scenario, as githubScenario describes it. */
export function fakeRepository(r) {
  const fullName = String(r?.fullName ?? "");
  if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(fullName)) throw new TypeError(`githubScenario: fullName is owner/name, got ${JSON.stringify(r?.fullName)}`);
  const visibility = r.visibility ?? "private";
  if (!["public", "private", "internal"].includes(visibility)) throw new TypeError(`githubScenario: visibility of ${fullName}: ${JSON.stringify(visibility)}`);
  const defaultBranch = r.defaultBranch ?? "main";
  const sha256 = r.objectFormat === "sha256";
  const shaOf = sha256 ? () => hex(32) : sha40;
  const tree = shaOf();
  const entries = new Map();
  for (const path of r.files ?? []) {
    const parts = String(path).split("/");
    for (let i = 1; i < parts.length; i++) entries.set(parts.slice(0, i).join("/"), { path: parts.slice(0, i).join("/"), mode: "040000", type: "tree", sha: shaOf() });
    entries.set(path, { path, mode: "100644", type: "blob", sha: shaOf(), size: 12 });
  }
  const [owner, name] = fullName.split("/");
  const empty = r.empty === true;
  return {
    id: fakeId(),
    name,
    full_name: fullName,
    owner: { login: owner },
    private: visibility !== "public",
    visibility,
    archived: r.archived === true,
    default_branch: defaultBranch,
    permissions: { admin: false, push: r.push !== false, pull: true },
    ...(sha256 ? { objectFormat: "sha256" } : {}),
    branches: empty ? {} : { [defaultBranch]: { sha: shaOf(), tree } },
    ...(empty ? { empty: true } : {}),
    trees: empty ? {} : { [tree]: { tree: [...entries.values()].sort((a, b) => (a.path < b.path ? -1 : 1)), truncated: r.truncated === true } },
  };
}

/** The repository `fullName` of a scenario: {id, installationId, defaultBranch, visibility}, or a throw. */
export function scenarioRepo(def, fullName) {
  for (const inst of def?.installations ?? []) {
    const r = (inst.repositories ?? []).find((x) => x.full_name === fullName);
    if (r) return { id: r.id, installationId: inst.id, defaultBranch: r.default_branch, visibility: r.visibility };
  }
  throw new Error(`scenarioRepo: no repository ${fullName} in the scenario`);
}

/**
 * What the App's install page sends back to the callback, per scenario:
 * `install` (the default) a code, the installation and `setup_action=install`;
 * `request` only `setup_action=request`, as for a member who may only ask the
 * organisation's owners; `code` only a code, all GitHub documents of this
 * return. A state given to the page comes back with each.
 */
export const INSTALL_RETURNS = Object.freeze(["install", "request", "code"]);

/** A scenario as POSTed, checked; throws a 400's message. */
function checkScenario(def) {
  const bad = (m) => {
    throw fakeError("E2E_GITHUB_FAKE", m);
  };
  const id = (v, what) => (Number.isSafeInteger(v) && v > 0 ? v : bad(`${what} is a positive integer`));
  if (!def || typeof def !== "object") bad("a scenario is an object");
  id(def.user?.id, "user.id");
  if (typeof def.user?.login !== "string" || def.user.login === "") bad("user.login is a string");
  if (!Array.isArray(def.installations) || def.installations.length === 0 || def.installations.length > 10) bad("installations is a list of 1 to 10");
  if (def.installReturn !== undefined && !INSTALL_RETURNS.includes(def.installReturn)) bad("installReturn is install, request or code");
  for (const inst of def.installations) {
    id(inst?.id, "installation.id");
    if (!Array.isArray(inst.repositories) || inst.repositories.length > 50) bad("installation.repositories is a list of at most 50");
    for (const r of inst.repositories) {
      id(r?.id, "repository.id");
      if (typeof r.full_name !== "string" || !r.full_name.includes("/")) bad("repository.full_name is owner/name");
      if (!["public", "private", "internal"].includes(r.visibility)) bad(`repository.visibility of ${r.full_name}`);
      if (!r.branches || typeof r.branches !== "object") bad(`repository.branches of ${r.full_name}`);
      for (const [name, b] of Object.entries(r.branches)) if (typeof b?.sha !== "string" || typeof b?.tree !== "string") bad(`branch ${name} of ${r.full_name} needs sha and tree`);
      for (const [sha, t] of Object.entries(r.trees ?? {})) if (!Array.isArray(t?.tree)) bad(`tree ${sha} of ${r.full_name} needs a tree list`);
    }
  }
  return def;
}

// --- The server ---------------------------------------------------------------------

/** The JSON GitHub gives for a repository: the scenario's own fields, less what only the fake reads. */
function repoJson(r) {
  const { branches, trees, empty, ...rest } = r;
  return rest;
}

function bearerOf(header) {
  const m = /^(?:bearer|token)\s+(\S+)$/i.exec(String(header ?? "").trim());
  return m ? m[1] : null;
}

function cookieOf(header, name) {
  for (const part of String(header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function readBody(req, max = BODY_MAX) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > max) {
        reject(fakeError("E2E_GITHUB_FAKE", "body too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const b64urlJson = (s) => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));

/**
 * The App's JWT as GitHub judges it: RS256, signed by the App's key, `iss`
 * the App's id, issued no later than a minute from now and expiring in the
 * future, at most ten minutes after it was issued. Null when it holds, else
 * GitHub's words.
 */
export function jwtProblem(jwt, { publicKey, appId, nowSec = Math.floor(Date.now() / 1000) }) {
  const parts = String(jwt ?? "").split(".");
  if (parts.length !== 3) return "A JSON web token could not be decoded";
  let head;
  let claims;
  try {
    head = b64urlJson(parts[0]);
    claims = b64urlJson(parts[1]);
  } catch {
    return "A JSON web token could not be decoded";
  }
  if (head?.alg !== "RS256") return "A JSON web token could not be decoded";
  const ok = cryptoVerify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), publicKey, Buffer.from(parts[2], "base64url"));
  if (!ok) return "A JSON web token could not be decoded";
  if (String(claims?.iss) !== String(appId)) return "Integration not found";
  if (!Number.isInteger(claims?.iat) || claims.iat > nowSec + 60) return "'Issued at' claim ('iat') must be an Integer representing a time in the past.";
  if (!Number.isInteger(claims?.exp) || claims.exp <= nowSec) return "'Expiration time' claim ('exp') must be a numeric value representing the future time at which the assertion expires.";
  if (claims.exp - claims.iat > 600) return "'Expiration time' claim ('exp') is too far in the future";
  return null;
}

/**
 * Start the fake on 127.0.0.1. Resolves {port, url, control(req, res) →
 * handled, health(), close()}; `control` answers the /github-fake routes for
 * the aux control server.
 */
export async function startGithubFake({ listenPort = 0, host = "127.0.0.1", config, log = () => {}, now = Date.now } = {}) {
  if (!Number.isInteger(listenPort) || listenPort < 0 || listenPort > 65535) throw new TypeError(`startGithubFake: listenPort is a port number, got ${JSON.stringify(listenPort)}`);
  if (host !== "127.0.0.1") throw new TypeError("startGithubFake: loopback only (127.0.0.1)");
  const cfg = checkConfig(config);
  const scenarios = new Map(); // sid → {sid, def, counts, requests}
  const installations = new Map(); // id → {sid, inst}
  const repos = new Map(); // id → {sid, installationId, repo}
  const codes = new Map(); // code → {sid, at, used}
  const userTokens = new Map(); // token → sid
  const appTokens = new Map(); // token → {sid, installationId, repoIds, until}
  const stray = [];

  const keep = (list, row) => {
    list.push(row);
    if (list.length > REQUESTS_KEPT) list.splice(0, list.length - REQUESTS_KEPT);
  };
  const record = (sc, row) => keep(sc ? sc.requests : stray, row);

  const send = (res, status, body, headers = {}) => {
    if (res.headersSent || res.destroyed) return;
    // Bytes go as they are: a raw blob.
    if (Buffer.isBuffer(body)) {
      res.writeHead(status, { "content-type": "application/octet-stream", "cache-control": "no-store", "content-length": body.length, ...headers });
      res.end(body);
      return;
    }
    const text = typeof body === "string" ? body : JSON.stringify(body);
    res.writeHead(status, { "content-type": typeof body === "string" ? "text/html; charset=utf-8" : "application/json; charset=utf-8", "cache-control": "no-store", "content-length": Buffer.byteLength(text), ...headers });
    res.end(text);
  };
  const page = (title, words) => `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1><p>${words}</p></body></html>\n`;
  const notFound = { message: "Not Found", documentation_url: "https://docs.github.com/rest" };

  function signedIn(req) {
    const sid = cookieOf(req.headers.cookie, GITHUB_FAKE_COOKIE);
    return sid ? scenarios.get(sid) ?? null : null;
  }

  /** The web flow's two pages: a code for the browser's GitHub account, back to the App's callback. */
  function authorize(req, res, url, row, { install }) {
    const state = url.searchParams.get("state") ?? "";
    if (url.searchParams.has("redirect_uri")) row.redirectUri = true;
    const sc = signedIn(req);
    if (sc && row.redirectUri) sc.counts.redirectUris += 1;
    if (!install && url.searchParams.get("client_id") !== cfg.clientId) return [sc, 404, page("Not Found", "No such application.")];
    // The install page is also reached from GitHub's own page for the App, which carries no state.
    if (!state && !install) return [sc, 400, page("Bad request", "A sign-in needs its state.")];
    if (!sc) return [null, 200, page("Sign in to GitHub", "e2e fake: no GitHub account is signed in in this browser.")];
    const back = new URL(cfg.callbackUrl);
    const returns = install ? sc.def.installReturn ?? "install" : "sign-in";
    if (returns === "request") back.searchParams.set("setup_action", "request");
    else {
      const code = hex(10);
      codes.set(code, { sid: sc.sid, at: now(), used: false });
      sc.counts.authorized += 1;
      back.searchParams.set("code", code);
      if (returns === "install") {
        back.searchParams.set("installation_id", String(sc.def.installations[0].id));
        back.searchParams.set("setup_action", "install");
      }
    }
    if (state) back.searchParams.set("state", state);
    return [sc, 302, "", { location: back.toString() }];
  }

  async function exchange(req, row) {
    const text = await readBody(req);
    const type = String(req.headers["content-type"] ?? "");
    let form;
    if (/json/i.test(type)) {
      try {
        form = new URLSearchParams(Object.entries(JSON.parse(text) ?? {}).map(([k, v]) => [k, String(v)]));
      } catch {
        form = new URLSearchParams();
      }
    } else form = new URLSearchParams(text);
    const code = form.get("code") ?? "";
    const held = codes.get(code);
    const sc = held ? scenarios.get(held.sid) ?? null : null;
    if (form.has("redirect_uri")) {
      row.redirectUri = true;
      if (sc) sc.counts.redirectUris += 1;
    }
    if (form.get("client_id") !== cfg.clientId || form.get("client_secret") !== cfg.clientSecret) {
      return [sc, { error: "incorrect_client_credentials", error_description: "The client_id and/or client_secret passed are incorrect." }];
    }
    if (!held || !sc || held.used || now() - held.at > CODE_LIFE_MS) {
      if (sc) sc.counts.refusedExchanges += 1;
      return [sc, { error: "bad_verification_code", error_description: "The code passed is incorrect or expired." }];
    }
    held.used = true;
    const token = `e2e-user-${hex(16)}`;
    userTokens.set(token, sc.sid);
    sc.counts.exchanged += 1;
    return [sc, { access_token: token, token_type: "bearer", scope: "" }];
  }

  async function appToken(req, m, row) {
    const problem = jwtProblem(bearerOf(req.headers.authorization), { publicKey: cfg.publicKey, appId: cfg.appId, nowSec: Math.floor(now() / 1000) });
    const held = installations.get(Number(m[1]));
    const sc = held ? scenarios.get(held.sid) ?? null : null;
    if (problem) {
      if (sc) sc.counts.badJwts += 1;
      return [sc, 401, { message: problem }];
    }
    if (!held || !sc) return [null, 404, notFound];
    let body = {};
    try {
      body = JSON.parse((await readBody(req)) || "{}");
    } catch {
      return [sc, 400, { message: "Problems parsing JSON" }];
    }
    const ids = Array.isArray(body.repository_ids) ? body.repository_ids : [];
    row.repositoryIds = ids;
    row.permissions = body.permissions ?? null;
    const own = new Set(held.inst.repositories.map((r) => r.id));
    if (ids.some((id) => !own.has(id))) return [sc, 422, { message: "There is at least one repository that does not exist or is not accessible to the parent installation." }];
    const token = `e2e-inst-${hex(16)}`;
    const until = now() + TOKEN_LIFE_MS;
    appTokens.set(token, { sid: sc.sid, installationId: held.inst.id, repoIds: new Set(ids.length ? ids : [...own]), until });
    sc.counts.installationTokens += 1;
    return [sc, 201, { token, expires_at: new Date(until).toISOString(), permissions: body.permissions ?? {}, repository_selection: "selected" }];
  }

  // --- Git data: a repository's blobs, trees, commits and branches ---

  const invalid = (message) => [422, { message }];
  /** A branch as a case set it: refusing updates, its `protected` flag, the rules that apply. */
  const protectionOf = (r, name) => r.git.protection.get(name) ?? { refuse: false, flag: false, rules: [] };

  /** Is `head` the commit `sha` or one of its ancestors: only then may a branch move from `head` to `sha` without force. */
  function descends(r, sha, head) {
    const seen = new Set();
    const todo = [sha];
    while (todo.length > 0) {
      const cur = todo.pop();
      if (cur === head) return true;
      if (seen.has(cur)) continue;
      seen.add(cur);
      todo.push(...(r.git.commits.get(cur)?.parents ?? []));
    }
    return false;
  }

  /** Every sha a tree entry may name: the blobs the repository holds and every entry of its trees. */
  function knownShas(r) {
    const known = new Set(r.git.blobs.keys());
    for (const t of Object.values(r.repo.trees ?? {})) for (const e of t.tree ?? []) known.add(e.sha);
    return known;
  }

  /** A tree from flat entries (no directories), kept and named. A size a scenario gave a file it holds no bytes of is kept with it. */
  function keepTree(r, entries) {
    const tree = [...entries].map(({ path, mode, type, sha, size }) => ({ path, mode, type, sha, ...(Number.isSafeInteger(size) ? { size } : {}) })).sort(byPath);
    const sha = treeSha(tree, formatOf(r.repo));
    r.repo.trees[sha] = { tree, truncated: false };
    return sha;
  }

  /** A commit, kept with how it came, and the renames a case's push declared in it. */
  function keepCommit(r, { message, tree, parents, by, authorSent, committerSent, renames = null, stamp }) {
    const sha = commitSha(tree, parents, message, stamp, formatOf(r.repo));
    r.git.commits.set(sha, { message, tree, parents: [...parents], by, authorSent, committerSent, at: new Date(now()).toISOString(), renames: renames && Object.keys(renames).length > 0 ? { ...renames } : null });
    return sha;
  }

  /** A blob as a tree lists it, with its size: its bytes' length where the fake holds them, else what the scenario gave. */
  const sized = (r, e) => {
    if (e.type !== "blob") return e;
    const bytes = r.git.blobs.get(e.sha);
    const size = bytes ? bytes.length : e.size;
    const { size: _given, ...rest } = e;
    return Number.isSafeInteger(size) ? { ...rest, size } : rest;
  };

  /** A ref as compare takes one: a commit's sha, or a branch's name for its head; null when it is neither. */
  const commitOf = (r, ref) => (r.git.commits.has(ref) ? ref : r.repo.branches[ref]?.sha ?? null);

  /** A commit and every commit it descends from, along all its parents, nearest first. */
  function lineage(r, sha) {
    const order = [];
    const seen = new Set();
    for (let todo = [sha]; todo.length > 0; ) {
      const next = [];
      for (const cur of todo) {
        if (seen.has(cur)) continue;
        seen.add(cur);
        order.push(cur);
        next.push(...(r.git.commits.get(cur)?.parents ?? []));
      }
      todo = next;
    }
    return order;
  }

  /** A commit's files: path → {sha, mode}. */
  const filesAt = (r, sha) => new Map((r.repo.trees[r.git.commits.get(sha)?.tree]?.tree ?? []).filter((e) => e.type !== "tree").map((e) => [e.path, { sha: e.sha, mode: e.mode || "100644" }]));

  /**
   * GitHub's compare of `base...head`: what changed from their merge base to
   * head, a file that left one path and arrived at another with the same
   * blob, or a rename a case's push declared on the way, `renamed`.
   */
  function compare(r, baseRef, headRef) {
    const base = commitOf(r, baseRef);
    const head = commitOf(r, headRef);
    if (!base || !head) return [404, notFound];
    const ofBase = lineage(r, base);
    const ofHead = lineage(r, head);
    const inBase = new Set(ofBase);
    const inHead = new Set(ofHead);
    const mergeBase = ofHead.find((c) => inBase.has(c));
    if (mergeBase === undefined) return [404, { message: `No common ancestor between ${baseRef} and ${headRef}.`, documentation_url: notFound.documentation_url }];
    const status = base === head ? "identical" : inHead.has(base) ? "ahead" : inBase.has(head) ? "behind" : "diverged";
    const ahead = ofHead.filter((c) => !inBase.has(c));
    const behind = ofBase.filter((c) => !inHead.has(c));
    // What each commit from the merge base to head declared, oldest first, chained: a→b then b→c is a→c.
    const chain = [];
    for (let sha = head, seen = new Set(); sha && sha !== mergeBase && !seen.has(sha); sha = r.git.commits.get(sha)?.parents[0]) {
      seen.add(sha);
      chain.unshift(sha);
    }
    const declared = new Map();
    for (const sha of chain) {
      for (const [from, to] of Object.entries(r.git.commits.get(sha)?.renames ?? {})) {
        const origin = [...declared].find(([, cur]) => cur === from)?.[0];
        if (origin !== undefined) declared.set(origin, to);
        else declared.set(from, to);
      }
    }
    const before = filesAt(r, mergeBase);
    const after = filesAt(r, head);
    const added = [...after.keys()].filter((p) => !before.has(p)).sort();
    const removed = [...before.keys()].filter((p) => !after.has(p)).sort();
    const files = [];
    const arrivals = new Set();
    const moved = new Set();
    for (const from of removed) {
      const named = declared.get(from);
      const to = named !== undefined && added.includes(named) && !arrivals.has(named) ? named : added.find((p) => !arrivals.has(p) && after.get(p).sha === before.get(from).sha);
      if (to === undefined) continue;
      arrivals.add(to);
      moved.add(from);
      files.push({ sha: after.get(to).sha, filename: to, status: "renamed", previous_filename: from });
    }
    for (const p of added) if (!arrivals.has(p)) files.push({ sha: after.get(p).sha, filename: p, status: "added" });
    for (const p of removed) if (!moved.has(p)) files.push({ sha: before.get(p).sha, filename: p, status: "removed" });
    for (const [p, e] of after) if (before.has(p) && (before.get(p).sha !== e.sha || before.get(p).mode !== e.mode)) files.push({ sha: e.sha, filename: p, status: "modified" });
    files.sort((x, y) => (x.filename < y.filename ? -1 : x.filename > y.filename ? 1 : 0));
    return [200, {
      status,
      ahead_by: ahead.length,
      behind_by: behind.length,
      total_commits: ahead.length,
      base_commit: { sha: base },
      merge_base_commit: { sha: mergeBase },
      commits: chain.slice(0, COMPARE_COMMITS_MAX).map((sha) => ({ sha, commit: { message: r.git.commits.get(sha).message }, parents: r.git.commits.get(sha).parents.map((p) => ({ sha: p })) })),
      files: files.slice(0, COMPARE_FILES_MAX),
    }];
  }

  /** A tree's files, without its directories, for a new tree to start from. */
  const flatOf = (r, sha) => new Map((r.repo.trees[sha]?.tree ?? []).filter((e) => e.type !== "tree").map((e) => [e.path, { mode: "100644", type: "blob", ...e }]));

  /** The commits on a branch or from a commit, newest first, along first parents. */
  function chain(r, from, max = HISTORY_MAX) {
    const out = [];
    for (let sha = from, seen = new Set(); sha && !seen.has(sha) && out.length < max; ) {
      seen.add(sha);
      const c = r.git.commits.get(sha);
      if (!c) break;
      out.push({ sha, ...c });
      sha = c.parents[0];
    }
    return out;
  }

  /** A tree by its sha, listed in full: a stored one, or a directory inside one, its paths from that directory down, truncated as the tree it is in. */
  function treeBySha(r, sha) {
    const stored = r.repo.trees?.[sha];
    if (stored) return { all: withDirs(stored.tree, formatOf(r.repo)), truncated: stored.truncated === true };
    for (const t of Object.values(r.repo.trees ?? {})) {
      const all = withDirs(t.tree, formatOf(r.repo));
      const dir = all.find((e) => e.type === "tree" && e.sha === sha);
      if (!dir) continue;
      const under = `${dir.path}/`;
      return { all: all.filter((e) => e.path.startsWith(under)).map((e) => ({ ...e, path: e.path.slice(under.length) })), truncated: t.truncated === true };
    }
    return null;
  }

  /** A list as GitHub pages it: `per_page` at most 100, a Link header while more follow. */
  function pageOf(items, url, origin) {
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const asked = Number(url.searchParams.get("per_page"));
    const size = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 100) : 30;
    const headers = {};
    if (page * size < items.length) {
      const next = new URL(`${origin}${url.pathname}${url.search}`);
      next.searchParams.set("page", String(page + 1));
      headers.link = `<${next.toString()}>; rel="next"`;
    }
    return [200, items.slice((page - 1) * size, page * size), headers];
  }

  /** GET under a repository. A raw blob answers its bytes, a Buffer. */
  function gitRead(r, rest, url, accept = "", origin = "") {
    let m;
    if (r.repo.empty && /^(git\/|commits\b)/.test(rest)) return [409, { message: "Git Repository is empty." }];
    if (rest === "pulls") return pullList(r, url, origin);
    if ((m = /^pulls\/(\d+)$/.exec(rest))) {
      const p = pullOf(r, Number(m[1]));
      return p ? [200, pullView(r, p, true)] : [404, notFound];
    }
    if ((m = /^pulls\/(\d+)\/files$/.exec(rest))) {
      const p = pullOf(r, Number(m[1]));
      return p ? pullFiles(r, p, url, origin) : [404, notFound];
    }
    if ((m = /^git\/commits\/([^/]+)$/.exec(rest))) {
      const sha = decodeURIComponent(m[1]);
      const c = r.git.commits.get(sha);
      return c ? [200, { sha, tree: { sha: c.tree }, parents: c.parents.map((p) => ({ sha: p })), message: c.message }] : [404, notFound];
    }
    if ((m = /^git\/blobs\/([^/]+)$/.exec(rest))) {
      const sha = decodeURIComponent(m[1]);
      const bytes = r.git.blobs.get(sha);
      if (!bytes) return [404, notFound];
      if (/\braw\b/.test(accept)) return [200, bytes, { "content-type": `${RAW_MEDIA_TYPE}; charset=utf-8` }];
      return [200, { sha, size: bytes.length, encoding: "base64", content: bytes.toString("base64") }];
    }
    if ((m = /^compare\/(.+?)\.\.\.(.+)$/.exec(rest))) return compare(r, decodeURIComponent(m[1]), decodeURIComponent(m[2]));
    if ((m = /^rules\/branches\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      return [200, protectionOf(r, name).rules.map((x) => ({ ...x }))];
    }
    if (rest === "branches") {
      const items = Object.keys(r.repo.branches).sort().map((name) => ({ name, commit: { sha: r.repo.branches[name].sha }, protected: protectionOf(r, name).flag }));
      return pageOf(items, url, origin);
    }
    if ((m = /^branches\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      const b = r.repo.branches[name];
      if (!b) return [404, { message: "Branch not found" }];
      return [200, { name, commit: { sha: b.sha, commit: { tree: { sha: b.tree } } }, protected: protectionOf(r, name).flag }];
    }
    if ((m = /^git\/trees\/([^/]+)$/.exec(rest))) {
      const sha = decodeURIComponent(m[1]);
      const t = treeBySha(r, sha);
      if (!t) return [404, notFound];
      const recursive = (url.searchParams.get("recursive") ?? "") !== "";
      return [200, { sha, tree: (recursive ? t.all : t.all.filter((e) => !e.path.includes("/"))).map((e) => sized(r, e)), truncated: recursive && t.truncated }];
    }
    if (rest === "commits") {
      const ref = url.searchParams.get("sha") ?? r.repo.default_branch;
      const from = r.repo.branches[ref]?.sha ?? (r.git.commits.has(ref) ? ref : null);
      if (!from) return [404, notFound];
      const asked = Number(url.searchParams.get("per_page"));
      const size = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 100) : 30;
      const list = chain(r, from, size).map((c) => ({ sha: c.sha, commit: { message: c.message, tree: { sha: c.tree } }, parents: c.parents.map((p) => ({ sha: p })) }));
      return [200, list];
    }
    return [404, notFound];
  }


  // --- Pull requests ---

  const pullOf = (r, n) => r.git.pulls.find((p) => p.number === n);
  function pullView(r, p, detail) {
    const sha = p.state === "open" ? r.repo.branches[p.head]?.sha ?? p.sha : p.sha;
    return {
      number: p.number, state: p.state, title: p.title, body: p.body, merged_at: p.merged ? p.mergedAt : null, closed_at: p.state === "closed" ? p.closedAt ?? null : null, ...(detail ? { merged: p.merged } : {}),
      head: { ref: p.head, sha }, base: { ref: p.base }, html_url: p.url, labels: p.labels.map((name) => ({ name })),
    };
  }
  /** The pull requests as GitHub pages them: `per_page` at most 100, a Link header while more follow. */
  function pullList(r, url, origin) {
    const want = url.searchParams.get("state") || "open";
    const base = url.searchParams.get("base");
    const head = url.searchParams.get("head");
    const owner = r.repo.full_name.split("/")[0];
    const items = r.git.pulls
      .filter((p) => (want === "all" || p.state === want) && (!base || p.base === base) && (!head || `${owner}:${p.head}` === head || p.head === head))
      .map((p) => pullView(r, p, false));
    return pageOf(items, url, origin);
  }
  /** A pull request's own diff, as GitHub lists its files: its head against where it left the base, the merge base kept once merged. */
  function pullFiles(r, p, url, origin) {
    const head = p.state === "open" ? r.repo.branches[p.head]?.sha ?? p.sha : p.sha;
    const base = p.merged ? p.mergeBase : r.repo.branches[p.base]?.sha;
    const [status, body] = base && head ? compare(r, base, head) : [404];
    const items = status === 200 ? body.files.map(({ sha, filename, status: how, previous_filename }) => ({ sha, filename, status: how, ...(previous_filename ? { previous_filename } : {}) })) : [];
    return pageOf(items, url, origin);
  }
  /** The pull request stops being open, with the head it had, closed now, and merged then when it was merged. */
  function settle(r, p, merged) {
    p.sha = r.repo.branches[p.head]?.sha ?? p.sha;
    p.state = "closed";
    p.merged = merged;
    p.closedAt = new Date(now()).toISOString();
    if (merged) p.mergedAt = p.closedAt;
  }
  /** Someone merges it on GitHub; see the control route's account of what the base becomes. Throws a `conflict` for a path both sides changed and no resolution names. */
  function mergePull(r, n, { method = "merge", files = {} } = {}) {
    const p = pullOf(r, n);
    if (!p || p.state !== "open") throw fakeError("E2E_GITHUB_FAKE", `pull request ${n} is not open`);
    if (!["merge", "squash", "rebase"].includes(method)) throw fakeError("E2E_GITHUB_FAKE", "method is merge, squash or rebase");
    const baseHead = r.repo.branches[p.base];
    const prHead = r.repo.branches[p.head];
    if (!baseHead || !prHead) throw fakeError("E2E_GITHUB_FAKE", "a branch of the pull request is gone");
    const start = mergeBaseOf(r, baseHead.sha, prHead.sha);
    const tree = keepTree(r, threeWay(r, baseHead.sha, prHead.sha, start, files).values());
    const parents = method === "merge" ? [baseHead.sha, prHead.sha] : [baseHead.sha];
    const message = method === "merge" ? `Merge pull request #${n} from ${p.head}` : `${p.title} (#${n})`;
    const commit = keepCommit(r, { message, tree, parents, by: "merge", authorSent: true, committerSent: true });
    r.repo.branches[p.base] = { sha: commit, tree };
    // Where it left the base, kept: its files stay its own diff once merged.
    p.mergeBase = start;
    settle(r, p, true);
    return { commit };
  }
  /** Where `head` left `base`: the nearest commit of head's history, over all parents, that base's holds; null for none. */
  function mergeBaseOf(r, base, head) {
    const inBase = new Set(lineage(r, base));
    return lineage(r, head).find((sha) => inBase.has(sha)) ?? null;
  }
  /**
   * Someone presses Update branch: the base merged into the pull request's branch, a commit whose parents are the branch's head and
   * the base's, the branch moved to it. Throws a `conflict` for a path both sides changed and no resolution names.
   */
  function updateBranch(r, n, { files = {} } = {}) {
    const p = pullOf(r, n);
    if (!p || p.state !== "open") throw fakeError("E2E_GITHUB_FAKE", `pull request ${n} is not open`);
    const baseHead = r.repo.branches[p.base];
    const prHead = r.repo.branches[p.head];
    if (!baseHead || !prHead) throw fakeError("E2E_GITHUB_FAKE", "a branch of the pull request is gone");
    const tree = keepTree(r, threeWay(r, prHead.sha, baseHead.sha, mergeBaseOf(r, baseHead.sha, prHead.sha), files).values());
    const commit = keepCommit(r, { message: `Merge branch '${p.base}' into ${p.head}`, tree, parents: [prHead.sha, baseHead.sha], by: "update", authorSent: true, committerSent: true });
    r.repo.branches[p.head] = { sha: commit, tree };
    return { commit };
  }
  /**
   * Two commits' files merged three ways from `start`: `ours` kept where only it changed, `theirs` taken where only it did. A path both
   * changed, each its own way, takes its resolution in `files`, bytes or null for none, and is otherwise refused as a `conflict`; a
   * resolution for any other path is refused too, as the unit fake (functions/test/github-fake.js) refuses it, since GitHub resolves
   * only what conflicts: a case can't mean one it never applies.
   */
  function threeWay(r, ours, theirsSha, start, files) {
    const mine = filesAt(r, ours);
    const theirs = filesAt(r, theirsSha);
    const origin = start ? filesAt(r, start) : new Map();
    const same = (x, y) => x?.sha === y?.sha;
    const out = new Map();
    const used = new Set();
    for (const path of new Set([...mine.keys(), ...theirs.keys(), ...origin.keys()])) {
      const a = mine.get(path);
      const b = theirs.get(path);
      const o = origin.get(path);
      let pick;
      if (same(a, b) || same(b, o)) pick = a;
      else if (same(a, o)) pick = b;
      else if (Object.hasOwn(files, path)) {
        used.add(path);
        pick = files[path] === null ? undefined : resolved(r, files[path]);
      } else throw fakeError("E2E_GITHUB_FAKE_CONFLICT", `${path} changed on both sides, and no resolution was given`);
      if (pick) out.set(path, { path, mode: pick.mode, type: "blob", sha: pick.sha });
    }
    const idle = Object.keys(files).filter((path) => !used.has(path));
    if (idle.length > 0) throw fakeError("E2E_GITHUB_FAKE", `${idle.join(", ")} ${idle.length === 1 ? "is" : "are"} in no conflict, so no resolution applies`);
    return out;
  }
  function resolved(r, base64) {
    const bytes = Buffer.from(String(base64), "base64");
    const sha = gitBlobSha(bytes, formatOf(r.repo));
    r.git.blobs.set(sha, bytes);
    return { sha, mode: "100644" };
  }
  function closePull(r, n) {
    const p = pullOf(r, n);
    if (!p) throw fakeError("E2E_GITHUB_FAKE", `no pull request ${n}`);
    if (p.state === "open") settle(r, p, false);
  }

  /** The logins a reviewer may be asked from: the scenario's user, and the accounts that hold its installations. */
  const collaborators = (sc, r) => new Set([sc?.def.user.login, ...(sc?.def.installations ?? []).map((i) => i.account?.login)].filter(Boolean));

  /** The writes of pull requests and branches by name; null for a route that is not one. */
  function pullWrite(r, method, rest, b, origin) {
    let m;
    if (method === "POST" && rest === "git/refs") {
      const name = typeof b.ref === "string" && b.ref.startsWith("refs/heads/") ? b.ref.slice("refs/heads/".length) : "";
      if (name === "" || typeof b.sha !== "string") return invalid("ref is invalid");
      if (r.repo.branches[name]) return invalid("Reference already exists");
      const c = r.git.commits.get(b.sha);
      if (!c) return invalid("Object does not exist");
      r.repo.branches[name] = { sha: b.sha, tree: c.tree };
      return [201, { ref: `refs/heads/${name}`, object: { sha: b.sha, type: "commit" } }];
    }
    if (method === "DELETE" && (m = /^git\/refs\/heads\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      if (!r.repo.branches[name]) return invalid("Reference does not exist");
      deleteBranch(r, name);
      return [204, ""];
    }
    if (method === "POST" && rest === "pulls") {
      if (typeof b.title !== "string" || b.title === "" || typeof b.head !== "string" || typeof b.base !== "string") return invalid("title, head and base are required");
      const head = b.head.includes(":") ? b.head.slice(b.head.indexOf(":") + 1) : b.head;
      if (!r.repo.branches[head]) return invalid("head is invalid");
      if (!r.repo.branches[b.base]) return invalid("base is invalid");
      if (r.git.pulls.some((p) => p.state === "open" && p.head === head)) return invalid(`A pull request already exists for ${r.repo.full_name.split("/")[0]}:${head}.`);
      // A head the base already holds, its start included, has nothing to pull.
      if (descends(r, r.repo.branches[b.base].sha, r.repo.branches[head].sha)) return invalid(`No commits between ${b.base} and ${head}`);
      const number = r.git.pulls.reduce((n, p) => Math.max(n, p.number), 0) + 1;
      const p = { number, state: "open", merged: false, title: b.title, body: typeof b.body === "string" ? b.body : "", head, base: b.base, sha: r.repo.branches[head].sha, labels: [], comments: [], reviewers: [], url: `${origin}/${r.repo.full_name}/pull/${number}` };
      r.git.pulls.push(p);
      return [201, pullView(r, p, true)];
    }
    if (method === "PATCH" && (m = /^pulls\/(\d+)$/.exec(rest))) {
      const p = pullOf(r, Number(m[1]));
      if (!p) return [404, notFound];
      if (b.state !== undefined && b.state !== "open" && b.state !== "closed") return invalid("state is invalid");
      // Retargeting, as Edit beside the title does: only while it is open, and only onto a branch the repository has.
      if (b.base !== undefined) {
        if (typeof b.base !== "string" || !r.repo.branches[b.base]) return invalid("Proposed base branch was not found");
        if (p.state !== "open") return invalid("Cannot change the base branch of a closed pull request.");
        p.base = b.base;
      }
      if (typeof b.title === "string") p.title = b.title;
      if (typeof b.body === "string") p.body = b.body;
      if (b.state === "closed" && p.state === "open") settle(r, p, false);
      else if (b.state === "open" && p.state === "closed") {
        if (p.merged) return invalid("Cannot reopen a merged pull request");
        if (!r.repo.branches[p.head]) return invalid("The head branch is gone");
        p.state = "open";
        delete p.closedAt;
      }
      return [200, pullView(r, p, true)];
    }
    if (method === "POST" && (m = /^issues\/(\d+)\/(labels|comments)$/.exec(rest))) {
      const p = pullOf(r, Number(m[1]));
      if (!p) return [404, notFound];
      if (m[2] === "labels") {
        if (!Array.isArray(b.labels) || !b.labels.every((l) => typeof l === "string" && l !== "")) return invalid("labels are invalid");
        for (const l of b.labels) if (!p.labels.includes(l)) p.labels.push(l);
        return [200, p.labels.map((name) => ({ name }))];
      }
      if (typeof b.body !== "string" || b.body === "") return invalid("body is required");
      p.comments.push(b.body);
      return [201, { id: p.comments.length, body: b.body }];
    }
    if (method === "POST" && (m = /^pulls\/(\d+)\/requested_reviewers$/.exec(rest))) {
      const p = pullOf(r, Number(m[1]));
      if (!p) return [404, notFound];
      if (!Array.isArray(b.reviewers) || !b.reviewers.every((l) => typeof l === "string" && l !== "")) return invalid("reviewers are invalid");
      const known = collaborators(scenarios.get(r.sid), r);
      if (b.reviewers.some((l) => !known.has(l))) return invalid("Reviews may only be requested from collaborators.");
      for (const l of b.reviewers) if (!p.reviewers.includes(l)) p.reviewers.push(l);
      return [201, pullView(r, p, true)];
    }
    return null;
  }

  /** POST, PATCH or DELETE under a repository: the Git Data API and pull requests, as the unit fake (functions/test/github-fake.js) serves them. */
  function gitWrite(r, method, rest, b, origin = "") {
    let m;
    if (method === "PUT") {
      m = /^contents\/(.+)$/.exec(rest);
      if (!m) return [404, notFound];
      const path = m[1].split("/").map(decodeURIComponent).join("/");
      if (typeof b.message !== "string" || typeof b.content !== "string") return invalid("message and content are required");
      const name = b.branch ?? r.repo.default_branch;
      const head = r.repo.branches[name];
      if (!head && !r.repo.empty) return [404, { message: `Branch ${name} not found` }];
      const entries = head ? flatOf(r, head.tree) : new Map();
      if (entries.has(path)) return invalid('Invalid request.\n\n"sha" wasn\'t supplied.');
      const bytes = Buffer.from(b.content, "base64");
      const sha = gitBlobSha(bytes, formatOf(r.repo));
      r.git.blobs.set(sha, bytes);
      entries.set(path, { path, mode: "100644", type: "blob", sha });
      const tree = keepTree(r, entries.values());
      r.git.made = (r.git.made ?? 0) + 1;
      const commit = keepCommit(r, { message: b.message, tree, parents: head ? [head.sha] : [], by: "app", authorSent: "author" in b, committerSent: "committer" in b, stamp: r.git.made });
      r.repo.branches[name] = { sha: commit, tree };
      delete r.repo.empty;
      return [201, { content: { path, sha }, commit: { sha: commit } }];
    }
    if (r.repo.empty) return [409, { message: "Git Repository is empty." }];
    const pulled = pullWrite(r, method, rest, b, origin);
    if (pulled) return pulled;
    if (method === "POST" && rest === "git/blobs") {
      if (typeof b.content !== "string") return invalid("content is required");
      if (b.encoding !== undefined && b.encoding !== "utf-8" && b.encoding !== "base64") return invalid("encoding is not supported");
      const bytes = b.encoding === "base64" ? Buffer.from(b.content, "base64") : Buffer.from(b.content, "utf8");
      const sha = gitBlobSha(bytes, formatOf(r.repo));
      r.git.blobs.set(sha, bytes);
      return [201, { sha }];
    }
    if (method === "POST" && rest === "git/trees") {
      if (!Array.isArray(b.tree)) return invalid("tree is required");
      let entries = new Map();
      if (b.base_tree !== undefined) {
        if (!r.repo.trees[b.base_tree]) return invalid("base_tree does not exist");
        entries = flatOf(r, b.base_tree);
      }
      const known = knownShas(r);
      const made = [];
      for (const e of b.tree) {
        if (!e || typeof e.path !== "string" || e.path === "" || e.path.startsWith("/") || e.path.endsWith("/") || e.path.split("/").some((s) => s === "" || s === "." || s === "..")) return invalid("tree path is invalid");
        if (e.content !== undefined && "sha" in e) return invalid("use either sha or content, not both");
        if ("sha" in e && e.sha === null) {
          if (!entries.delete(e.path)) return invalid(`${e.path} does not exist and cannot be deleted`);
          continue;
        }
        let sha = e.sha;
        if (e.content !== undefined) {
          if (typeof e.content !== "string") return invalid("content must be a string");
          const bytes = Buffer.from(e.content, "utf8");
          sha = gitBlobSha(bytes, formatOf(r.repo));
          made.push([sha, bytes]);
        } else if (typeof sha !== "string" || !known.has(sha)) return invalid(`${e.path} names a sha that does not exist`);
        entries.set(e.path, { path: e.path, mode: e.mode || "100644", type: e.type || "blob", sha });
      }
      // Nothing is kept from a tree GitHub refuses.
      for (const [sha, bytes] of made) r.git.blobs.set(sha, bytes);
      const sha = keepTree(r, entries.values());
      return [201, { sha, tree: withDirs(r.repo.trees[sha].tree, formatOf(r.repo)), truncated: false }];
    }
    if (method === "POST" && rest === "git/commits") {
      if (typeof b.message !== "string" || !Array.isArray(b.parents) || typeof b.tree !== "string" || !r.repo.trees[b.tree]) return invalid("a commit needs a message, a tree and parents");
      if (!b.parents.every((p) => typeof p === "string" && r.git.commits.has(p))) return invalid("a parent does not exist");
      // GitHub dates each commit it makes, with no author or committer sent: a count stands in for that time, so a commit asked for
      // again, the same tree on the same parents with the same message, is a new one, as a pull request opened again after a merge
      // commit took the first needs it to be.
      r.git.made = (r.git.made ?? 0) + 1;
      const sha = keepCommit(r, { message: b.message, tree: b.tree, parents: b.parents, by: "app", authorSent: "author" in b, committerSent: "committer" in b, stamp: r.git.made });
      return [201, { sha, tree: { sha: b.tree }, parents: b.parents.map((p) => ({ sha: p })), message: b.message }];
    }
    if (method === "POST" && (m = /^statuses\/([^/]+)$/.exec(rest))) {
      const sha = decodeURIComponent(m[1]);
      if (!r.git.commits.has(sha)) return invalid(`No commit found for SHA: ${sha}`);
      if (!["error", "failure", "pending", "success"].includes(b.state)) return invalid("state is not included in the list");
      if (b.description !== undefined && (typeof b.description !== "string" || [...b.description].length > 140)) return invalid("description is too long (maximum is 140 characters)");
      const kept = { state: b.state, description: b.description ?? null, context: typeof b.context === "string" ? b.context : "default", target_url: typeof b.target_url === "string" ? b.target_url : null };
      if (!r.git.statuses.has(sha)) r.git.statuses.set(sha, []);
      r.git.statuses.get(sha).push(kept);
      return [201, { id: [...r.git.statuses.values()].flat().length, ...kept, created_at: new Date(now()).toISOString() }];
    }
    if (method === "PATCH" && (m = /^git\/refs\/heads\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      const head = r.repo.branches[name];
      if (!head) return [404, notFound];
      const c = typeof b.sha === "string" ? r.git.commits.get(b.sha) : undefined;
      if (!c) return invalid("Object does not exist");
      if (protectionOf(r, name).refuse) return invalid(`Protected branch update failed for refs/heads/${name}.`);
      if (b.force !== true && !descends(r, b.sha, head.sha)) return invalid("Update is not a fast forward");
      r.repo.branches[name] = { sha: b.sha, tree: c.tree };
      return [200, { ref: `refs/heads/${name}`, object: { sha: b.sha, type: "commit" } }];
    }
    return [404, notFound];
  }

  /**
   * A change made on GitHub: a commit on the head, as a person's push makes
   * it, that the branch moves to whatever it refuses. Each rename moves a file
   * the head holds to a path nothing holds, before `files` are applied. A
   * seed is the branch's first push, onto the root commit the scenario named.
   */
  function push(r, { branch, files = {}, renames = {}, message, seed = false }) {
    const head = r.repo.branches[branch];
    if (!head) throw fakeError("E2E_GITHUB_FAKE", `no branch ${branch}`);
    // A seed gives the scenario's tree its bytes, so it comes before anything else changes the branch.
    if (seed && r.git.commits.get(head.sha)?.by !== "scenario") throw fakeError("E2E_GITHUB_FAKE", `a seed is ${branch}'s first push, and its head has moved since the scenario named it`);
    const isMap = (v) => v && typeof v === "object" && !Array.isArray(v);
    if (!isMap(files) || !isMap(renames)) throw fakeError("E2E_GITHUB_FAKE", "files is {path: base64 | null} and renames {from: to}");
    if (Object.keys(files).length + Object.keys(renames).length === 0) throw fakeError("E2E_GITHUB_FAKE", "a push changes at least one file");
    const badPath = (p) => typeof p !== "string" || p === "" || p.startsWith("/") || p.endsWith("/");
    const entries = flatOf(r, head.tree);
    for (const [from, to] of Object.entries(renames)) {
      if (badPath(from) || badPath(to) || from === to) throw fakeError("E2E_GITHUB_FAKE", `a bad rename: ${JSON.stringify([from, to])}`);
      const e = entries.get(from);
      if (!e) throw fakeError("E2E_GITHUB_FAKE", `${from} is not on ${branch}`);
      if (entries.has(to)) throw fakeError("E2E_GITHUB_FAKE", `${to} is on ${branch} already`);
      entries.delete(from);
      entries.set(to, { ...e, path: to });
    }
    for (const [path, content] of Object.entries(files)) {
      if (badPath(path)) throw fakeError("E2E_GITHUB_FAKE", `a bad path: ${JSON.stringify(path)}`);
      if (content === null) {
        if (!entries.delete(path)) throw fakeError("E2E_GITHUB_FAKE", `${path} is not on ${branch}`);
        continue;
      }
      if (typeof content !== "string") throw fakeError("E2E_GITHUB_FAKE", `${path}: base64 or null`);
      const bytes = Buffer.from(content, "base64");
      const sha = gitBlobSha(bytes, formatOf(r.repo));
      r.git.blobs.set(sha, bytes);
      entries.set(path, { path, mode: entries.get(path)?.mode ?? "100644", type: "blob", sha });
    }
    const tree = keepTree(r, entries.values());
    const commit = keepCommit(r, { message: typeof message === "string" && message !== "" ? message : seed ? SEED_MESSAGE : "Edit on GitHub", tree, parents: [head.sha], by: "push", authorSent: true, committerSent: true, renames });
    r.repo.branches[branch] = { sha: commit, tree };
    return { commit, tree };
  }

  /** A branch deleted on GitHub: its name answers 404 from now on, and its commits stay, as GitHub keeps them. */
  function deleteBranch(r, branch) {
    const head = r.repo.branches[branch];
    if (!head) throw fakeError("E2E_GITHUB_FAKE", `no branch ${branch}`);
    // GitHub closes a pull request whose head branch goes, and does not merge it.
    for (const p of r.git.pulls) if (p.state === "open" && p.head === branch) settle(r, p, false);
    delete r.repo.branches[branch];
    r.git.protection.delete(branch);
    return { branch, head: head.sha };
  }

  /** A branch's commits, newest first, each with its files and what it changed, and every blob's bytes. */
  function history(r, branch) {
    const head = r.repo.branches[branch];
    if (!head) throw fakeError("E2E_GITHUB_FAKE", `no branch ${branch}`);
    const commits = chain(r, head.sha).map((c) => {
      const files = filesOf(r.repo.trees[c.tree]);
      let changed = null;
      const parent = c.parents[0] ? r.git.commits.get(c.parents[0]) : undefined;
      if (parent) {
        const before = filesOf(r.repo.trees[parent.tree]);
        changed = {};
        for (const [p, sha] of Object.entries(files)) if (before[p] !== sha) changed[p] = sha;
        for (const p of Object.keys(before)) if (!(p in files)) changed[p] = null;
      }
      return { sha: c.sha, message: c.message, tree: c.tree, parents: [...c.parents], by: c.by, authorSent: c.authorSent, committerSent: c.committerSent, at: c.at, files, changed, renames: c.renames ? { ...c.renames } : null };
    });
    return { branch, head: head.sha, commits, blobs: Object.fromEntries([...r.git.blobs].map(([sha, bytes]) => [sha, bytes.toString("base64")])) };
  }

  async function handle(req, res) {
    const url = new URL(req.url ?? "/", "http://fake.invalid");
    const path = url.pathname;
    const method = req.method ?? "GET";
    const row = { t: new Date(now()).toISOString(), method, path: path + (url.searchParams.has("recursive") ? `?recursive=${url.searchParams.get("recursive")}` : ""), as: "anon", status: null, ua: String(req.headers["user-agent"] ?? "").slice(0, 80) };
    let sc = null;
    const reply = (status, body, headers) => {
      row.status = status;
      record(sc, row);
      send(res, status, body, headers);
    };
    let m;
    try {
      if (method === "GET" && (path === "/login/oauth/authorize" || (m = /^\/apps\/([^/]+)\/installations\/new$/.exec(path)))) {
        row.as = "web";
        if (m && decodeURIComponent(m[1]) !== cfg.slug) return reply(404, page("Not Found", "No such app."));
        const [owner, status, body, headers] = authorize(req, res, url, row, { install: Boolean(m) });
        sc = owner;
        return reply(status, body, headers);
      }
      if (method === "GET" && path === "/new") {
        row.as = "web";
        const filled = ["owner", "name", "visibility"].map((k) => `${k}: ${(url.searchParams.get(k) ?? "").replace(/[^\w.@-]/g, "?")}`).join(", ");
        return reply(200, page("Create a new repository", filled));
      }
      if (method === "POST" && path === "/login/oauth/access_token") {
        row.as = "web";
        const [owner, body] = await exchange(req, row);
        sc = owner;
        if (/json/i.test(String(req.headers.accept ?? ""))) return reply(200, body);
        return reply(200, new URLSearchParams(body).toString(), { "content-type": "application/x-www-form-urlencoded; charset=utf-8" });
      }
      if (method === "POST" && (m = /^\/app\/installations\/(\d+)\/access_tokens$/.exec(path))) {
        row.as = "app";
        const [owner, status, body] = await appToken(req, m, row);
        sc = owner;
        return reply(status, body);
      }
      const token = bearerOf(req.headers.authorization);
      const asUser = token ? userTokens.get(token) : undefined;
      const asApp = token ? appTokens.get(token) : undefined;
      if (asUser) {
        row.as = "user";
        sc = scenarios.get(asUser) ?? null;
      } else if (asApp) {
        row.as = "installation";
        sc = scenarios.get(asApp.sid) ?? null;
        if (asApp.until <= now()) return reply(401, { message: "Bad credentials" });
      }

      if (method === "GET" && (path === "/user" || path === "/user/installations" || (m = /^\/user\/installations\/(\d+)\/repositories$/.exec(path)))) {
        if (!asUser || !sc) return reply(401, { message: "Bad credentials" });
        if (path === "/user") return reply(200, { id: sc.def.user.id, login: sc.def.user.login, type: "User" });
        if (path === "/user/installations") {
          const list = sc.def.installations.map((i) => ({ id: i.id, account: i.account, app_slug: cfg.slug, repository_selection: i.repository_selection ?? "selected", target_type: "Organization" }));
          return reply(200, { total_count: list.length, installations: list });
        }
        const inst = sc.def.installations.find((i) => i.id === Number(m[1]));
        if (!inst) return reply(404, notFound);
        return reply(200, { total_count: inst.repositories.length, repository_selection: inst.repository_selection ?? "selected", repositories: inst.repositories.map(repoJson) });
      }

      // As the App, for the repositories its installation token names, by id or by name, as GitHub serves both.
      const mine = (r) => Boolean(asApp && r && asApp.repoIds.has(r.repo.id) && r.sid === asApp.sid);
      if (method === "GET" && (m = /^\/repositories\/(\d+)$/.exec(path))) {
        if (!asApp) return reply(401, { message: "Bad credentials" });
        const r = repos.get(Number(m[1]));
        return mine(r) ? reply(200, repoJson(r.repo)) : reply(404, notFound);
      }
      let r;
      let rest = null;
      if ((m = /^\/repositories\/(\d+)\/(.+)$/.exec(path))) {
        if (!asApp) return reply(401, { message: "Bad credentials" });
        r = repos.get(Number(m[1]));
        rest = m[2];
      } else if ((m = /^\/repos\/([^/]+)\/([^/]+)\/(.+)$/.exec(path))) {
        if (!asApp) return reply(401, { message: "Bad credentials" });
        const fullName = `${decodeURIComponent(m[1])}/${decodeURIComponent(m[2])}`.toLowerCase();
        r = [...repos.values()].find((x) => mine(x) && x.repo.full_name.toLowerCase() === fullName);
        rest = m[3];
      }
      if (rest !== null) {
        if (!mine(r)) return reply(404, notFound);
        if (method === "GET") {
          const [status, body, headers] = gitRead(r, rest, url, String(req.headers.accept ?? ""), `http://${req.headers.host ?? "127.0.0.1"}`);
          return reply(status, body, headers);
        }
        if (method === "POST" || method === "PATCH" || method === "PUT" || method === "DELETE") {
          let body;
          try {
            body = JSON.parse((await readBody(req, GIT_BODY_MAX)) || "{}");
          } catch (err) {
            if (err?.code === "E2E_GITHUB_FAKE") return reply(413, { message: "the e2e fake takes bodies up to 140 MiB" });
            return reply(400, { message: "Problems parsing JSON" });
          }
          const [status, out] = gitWrite(r, method, rest, body && typeof body === "object" ? body : {}, `http://${req.headers.host ?? "127.0.0.1"}`);
          return reply(status, out);
        }
      }
      return reply(404, notFound);
    } catch (err) {
      log({ kind: "github-fake", error: String(err?.message ?? err).slice(0, 300), path });
      return reply(500, { message: "the e2e fake failed" });
    }
  }

  // --- Control ---

  /** A repository the fake answers for from now on, with each head it names a root commit holding the scenario's tree. */
  function hold(sid, inst, r) {
    r.trees ??= {};
    const git = { blobs: new Map(), commits: new Map(), protection: new Map(), statuses: new Map(), pulls: [] };
    for (const b of Object.values(r.branches)) git.commits.set(b.sha, { message: ROOT_MESSAGE, tree: b.tree, parents: [], by: "scenario", authorSent: true, committerSent: true, at: new Date(now()).toISOString() });
    repos.set(r.id, { sid, installationId: inst.id, repo: r, git });
  }

  /** The person lets the App use one more repository on GitHub. */
  function grant(sid, installationId, repository) {
    const sc = scenarios.get(sid);
    const inst = sc?.def.installations.find((i) => i.id === installationId);
    if (!inst) throw fakeError("E2E_GITHUB_FAKE", `no installation ${installationId} in the scenario`);
    checkScenario({ user: sc.def.user, installations: [{ ...inst, repositories: [...inst.repositories, repository] }] });
    if (repos.has(repository.id)) throw fakeError("E2E_GITHUB_FAKE_TAKEN", `repository ${repository.id} is in a scenario already`);
    inst.repositories.push(repository);
    hold(sid, inst, repository);
    return repository.id;
  }

  function addScenario(def) {
    checkScenario(def);
    const ids = { inst: [], repo: [] };
    for (const inst of def.installations) {
      if (installations.has(inst.id) || ids.inst.includes(inst.id)) throw fakeError("E2E_GITHUB_FAKE_TAKEN", `installation ${inst.id} is another scenario's`);
      ids.inst.push(inst.id);
      for (const r of inst.repositories) {
        if (repos.has(r.id) || ids.repo.includes(r.id)) throw fakeError("E2E_GITHUB_FAKE_TAKEN", `repository ${r.id} is another scenario's`);
        ids.repo.push(r.id);
      }
    }
    const sid = hex(16);
    const sc = { sid, def, counts: { authorized: 0, exchanged: 0, refusedExchanges: 0, redirectUris: 0, installationTokens: 0, badJwts: 0 }, requests: [] };
    scenarios.set(sid, sc);
    for (const inst of def.installations) {
      installations.set(inst.id, { sid, inst });
      for (const r of inst.repositories) {
        hold(sid, inst, r);
      }
    }
    log({ kind: "github-fake", scenario: sid, login: def.user.login, installations: ids.inst, repositories: ids.repo });
    return sid;
  }

  function forget(sid) {
    const sc = scenarios.get(sid);
    if (!sc) return false;
    scenarios.delete(sid);
    for (const inst of sc.def.installations) {
      installations.delete(inst.id);
      for (const r of inst.repositories) repos.delete(r.id);
    }
    for (const [k, v] of codes) if (v.sid === sid) codes.delete(k);
    for (const [k, v] of userTokens) if (v === sid) userTokens.delete(k);
    for (const [k, v] of appTokens) if (v.sid === sid) appTokens.delete(k);
    return true;
  }

  const view = (sc) => ({ sid: sc.sid, user: { ...sc.def.user }, counts: { ...sc.counts }, requests: sc.requests.map((r) => ({ ...r })) });

  /** The /github-fake routes, for the aux control server: true when it answered. */
  function control(req, res) {
    const path = (req.url ?? "").split("?")[0];
    if (path !== GITHUB_FAKE_CONTROL && !path.startsWith(`${GITHUB_FAKE_CONTROL}/`)) return false;
    const rest = path.slice(GITHUB_FAKE_CONTROL.length);
    const method = req.method ?? "GET";
    const one = /^\/scenarios\/([0-9a-f]{32})$/.exec(rest);
    if (rest === "/scenarios" && method === "POST") {
      readBody(req)
        .then((text) => {
          const sid = addScenario(JSON.parse(text));
          send(res, 200, { ok: true, sid });
        })
        .catch((err) => send(res, err?.code === "E2E_GITHUB_FAKE_TAKEN" ? 409 : 400, { error: String(err?.message ?? err) }));
      return true;
    }
    const granted = /^\/scenarios\/([0-9a-f]{32})\/installations\/(\d+)\/repositories$/.exec(rest);
    if (granted && method === "POST") {
      readBody(req)
        .then((text) => send(res, 200, { ok: true, id: grant(granted[1], Number(granted[2]), JSON.parse(text).repository) }))
        .catch((err) => send(res, err?.code === "E2E_GITHUB_FAKE_TAKEN" ? 409 : 400, { error: String(err?.message ?? err) }));
      return true;
    }
    if (one && method === "GET") {
      const sc = scenarios.get(one[1]);
      send(res, sc ? 200 : 404, sc ? view(sc) : { error: "no such scenario" });
      return true;
    }
    if (one && method === "DELETE") {
      req.resume();
      send(res, 200, { ok: true, removed: forget(one[1]) });
      return true;
    }
    if (rest === "/stray" && method === "GET") {
      send(res, 200, { requests: stray.map((r) => ({ ...r })) });
      return true;
    }
    const gone = /^\/scenarios\/([0-9a-f]{32})\/repos\/(\d+)\/branches\/(.+)$/.exec(rest);
    if (gone) {
      req.resume();
      const r = repos.get(Number(gone[2]));
      if (method !== "DELETE") send(res, 405, { error: "a branch is DELETEd" });
      else if (!r || r.sid !== gone[1]) send(res, 404, { error: "no such repository in that scenario" });
      else {
        try {
          const made = deleteBranch(r, decodeURIComponent(gone[3]));
          log({ kind: "github-fake", scenario: r.sid, deleteBranch: r.repo.id, branch: made.branch });
          send(res, 200, { ok: true, ...made });
        } catch (err) {
          send(res, 404, { error: String(err?.message ?? err) });
        }
      }
      return true;
    }
    const pulls = /^\/scenarios\/([0-9a-f]{32})\/repos\/(\d+)\/pulls(?:\/(\d+)\/(merge|close|update))?$/.exec(rest);
    if (pulls) {
      const r = repos.get(Number(pulls[2]));
      const wanted = pulls[4] === undefined ? "GET" : "POST";
      if (method !== wanted) {
        req.resume();
        send(res, 405, { error: `${pulls[4] ?? "pulls"} is ${wanted}` });
      } else if (!r || r.sid !== pulls[1]) {
        req.resume();
        send(res, 404, { error: "no such repository in that scenario" });
      } else if (pulls[4] === undefined) {
        req.resume();
        send(res, 200, { ok: true, pulls: r.git.pulls.map((p) => ({ number: p.number, state: p.state, merged: p.merged, closedAt: p.state === "closed" ? p.closedAt ?? null : null, title: p.title, body: p.body, head: p.head, base: p.base, sha: p.state === "open" ? r.repo.branches[p.head]?.sha ?? p.sha : p.sha, labels: [...p.labels], comments: [...p.comments], reviewers: [...p.reviewers], html_url: p.url })) });
      } else {
        readBody(req, GIT_BODY_MAX)
          .then((text) => {
            const body = JSON.parse(text || "{}") ?? {};
            const n = Number(pulls[3]);
            if (pulls[4] === "close") {
              closePull(r, n);
              log({ kind: "github-fake", scenario: r.sid, closePull: r.repo.id, number: n });
              return send(res, 200, { ok: true });
            }
            if (pulls[4] === "update") {
              const made = updateBranch(r, n, { files: body.files ?? {} });
              log({ kind: "github-fake", scenario: r.sid, updateBranch: r.repo.id, number: n });
              return send(res, 200, { ok: true, ...made });
            }
            const made = mergePull(r, n, { method: body.method, files: body.files ?? {} });
            log({ kind: "github-fake", scenario: r.sid, mergePull: r.repo.id, number: n, method: body.method ?? "merge" });
            return send(res, 200, { ok: true, ...made });
          })
          .catch((err) => send(res, err?.code === "E2E_GITHUB_FAKE_CONFLICT" ? 409 : 400, { error: String(err?.message ?? err) }));
      }
      return true;
    }
    const git = /^\/scenarios\/([0-9a-f]{32})\/repos\/(\d+)\/(history|push|protection|statuses)$/.exec(rest);
    if (git) {
      const r = repos.get(Number(git[2]));
      const what = git[3];
      const wanted = { history: "GET", push: "POST", protection: "PUT", statuses: "GET" }[what];
      if (method !== wanted) {
        req.resume();
        send(res, 405, { error: `${what} is ${wanted}` });
        return true;
      }
      if (!r || r.sid !== git[1]) {
        req.resume();
        send(res, 404, { error: "no such repository in that scenario" });
        return true;
      }
      const branchOf = (v) => (typeof v === "string" && v !== "" ? v : r.repo.default_branch);
      if (what === "statuses") {
        req.resume();
        send(res, 200, { ok: true, statuses: Object.fromEntries([...r.git.statuses].map(([sha, list]) => [sha, list.map((x) => ({ ...x }))])) });
        return true;
      }
      if (what === "history") {
        req.resume();
        try {
          send(res, 200, history(r, branchOf(new URL(req.url ?? "/", "http://fake.invalid").searchParams.get("branch"))));
        } catch (err) {
          send(res, 404, { error: String(err?.message ?? err) });
        }
        return true;
      }
      readBody(req, GIT_BODY_MAX)
        .then((text) => {
          const body = JSON.parse(text || "{}") ?? {};
          const branch = branchOf(body.branch);
          if (what === "push") {
            const made = push(r, { branch, files: body.files ?? {}, renames: body.renames ?? {}, message: body.message, seed: body.seed === true });
            log({ kind: "github-fake", scenario: r.sid, push: r.repo.id, branch, files: Object.keys(body.files ?? {}).length, renames: Object.keys(body.renames ?? {}).length, ...(body.seed === true ? { seed: true } : {}) });
            return send(res, 200, { ok: true, ...made });
          }
          if (!r.repo.branches[branch]) throw fakeError("E2E_GITHUB_FAKE", `no branch ${branch}`);
          const had = protectionOf(r, branch);
          for (const k of ["refuse", "flag"]) if (body[k] !== undefined && typeof body[k] !== "boolean") throw fakeError("E2E_GITHUB_FAKE", `${k} is a boolean`);
          if (body.rules !== undefined && !(Array.isArray(body.rules) && body.rules.every((x) => x && typeof x === "object"))) throw fakeError("E2E_GITHUB_FAKE", "rules is a list of objects");
          const next = { refuse: body.refuse ?? had.refuse, flag: body.flag ?? had.flag, rules: body.rules ?? had.rules };
          r.git.protection.set(branch, next);
          log({ kind: "github-fake", scenario: r.sid, protection: r.repo.id, branch, refuse: next.refuse, flag: next.flag, rules: next.rules.length });
          return send(res, 200, { ok: true, branch, ...next });
        })
        .catch((err) => send(res, 400, { error: String(err?.message ?? err) }));
      return true;
    }
    req.resume();
    send(res, 404, { error: "no such route" });
    return true;
  }

  const server = createServer((req, res) => void handle(req, res));
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(listenPort, host, resolve);
  });
  const port = server.address().port;
  log({ kind: "github-fake", ready: true, port, callback: cfg.callbackUrl });
  return {
    port,
    url: `http://${host}:${port}`,
    control,
    health: () => ({ port, scenarios: scenarios.size }),
    close: async () => {
      server.closeAllConnections?.();
      await new Promise((r) => server.close(() => r()));
    },
  };
}

// --- The client -----------------------------------------------------------------------

/**
 * A spec's handle on its stack's fake (needs: ["github-fake"]):
 *   origin                    the fake's address (GitHub's web and API base)
 *   scenario(def) → {sid, def}  register a scenario (githubScenario builds one)
 *   signIn(user, sid)         sign that scenario's GitHub account in, in the
 *                             user's browser (the cookie, on the fake's origin)
 *   stats(sid)                {sid, user, counts, requests}
 *   forget(sid)               drop it (call it in finally)
 *   grant(sid, installationId, repository)   let the App use one more
 *                             repository (fakeRepository builds one) → {id}
 *   webhookSecret()           the secret the github function checks deliveries with
 *   history(sid, repoId, {branch})   {branch, head, commits, blobs}: the
 *                             branch's commits, newest first, with their
 *                             files and changes, and every blob's bytes
 *   push(sid, repoId, {branch, files, renames, message})   a change made
 *                             on GitHub, `files` {path: Buffer | string |
 *                             null}, `renames` {from: to}: a new commit the
 *                             branch moves to → {commit, tree}
 *   seed(sid, repoId, {branch, files, message})   the branch's first push,
 *                             giving the scenario's tree its bytes (a
 *                             scenario's own files have none) → {commit,
 *                             tree}; refused once anything moved the head
 *   deleteBranch(sid, repoId, {branch})   the branch deleted on GitHub →
 *                             {branch, head}
 *   protect(sid, repoId, {branch, refuse, flag, rules})   the branch refusing
 *                             updates, its `protected` flag, its rules
 *   statuses(sid, repoId)     {statuses: {sha: [{state, description,
 *                             context, target_url}]}}: every commit status
 *                             GitHub took, oldest first
 *   pulls(sid, repoId)        {pulls: [...]}: every pull request, each
 *                             with `closedAt`, the `closed_at` GitHub serves
 *   mergePull(sid, repoId, n, {method, files})   merge it → {commit};
 *                             `files` {path: Buffer | string | null}, the
 *                             resolution of each path both sides changed,
 *                             and of no other
 *   closePull(sid, repoId, n) close it unmerged
 *   updateBranch(sid, repoId, n, {files})   Update branch → {commit}
 * E2E_CAPABILITY without the capability; E2E_GITHUB_FAKE when a control
 * route answers otherwise than 200.
 */
export function githubFake(target, { fetchImpl = fetch } = {}) {
  if (target?.kind !== "local") throw fakeError("E2E_CAPABILITY", "the fake GitHub exists only on a local stack");
  if (!target.capabilities?.has?.(GITHUB_FAKE)) throw fakeError("E2E_CAPABILITY", `stack ${target.runId} has no fake GitHub (build it with --github-fake)`);
  const ports = target.stack?.ports ?? {};
  const port = ports[GITHUB_FAKE_ROLE];
  if (!Number.isInteger(port) || !Number.isInteger(ports.gate)) throw fakeError("E2E_CAPABILITY", `stack ${target.runId}: no ${GITHUB_FAKE_ROLE} or gate port in its block`);
  const origin = `http://127.0.0.1:${port}`;
  const controlUrl = `http://127.0.0.1:${ports.gate}${GITHUB_FAKE_CONTROL}`;
  const call = async (method, path, body) => {
    const r = await fetchImpl(`${controlUrl}${path}`, { method, headers: body === undefined ? {} : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    if (r.status !== 200) throw fakeError("E2E_GITHUB_FAKE", `fake GitHub control ${method} ${path}: ${r.status} ${text.slice(0, 300)}`);
    return JSON.parse(text);
  };
  const sidOf = (x) => {
    const sid = typeof x === "string" ? x : x?.sid;
    if (typeof sid !== "string" || !/^[0-9a-f]{32}$/.test(sid)) throw new TypeError(`githubFake: a scenario's sid, got ${JSON.stringify(x)}`);
    return sid;
  };
  const repoPath = (scenario, repoId) => {
    if (!Number.isSafeInteger(repoId) || repoId <= 0) throw new TypeError(`githubFake: a repository id, got ${JSON.stringify(repoId)}`);
    return `/scenarios/${sidOf(scenario)}/repos/${repoId}`;
  };
  return {
    port,
    origin,
    controlUrl,
    async scenario(def) {
      const { sid } = await call("POST", "/scenarios", def);
      return { sid, def };
    },
    async signIn(user, scenario) {
      if (!user?.context?.addCookies) throw new TypeError("githubFake.signIn: a User of a BrowserPool");
      await user.context.addCookies([{ name: GITHUB_FAKE_COOKIE, value: sidOf(scenario), url: origin }]);
    },
    grant: (scenario, installationId, repository) => call("POST", `/scenarios/${sidOf(scenario)}/installations/${installationId}/repositories`, { repository }),
    stats: (scenario) => call("GET", `/scenarios/${sidOf(scenario)}`),
    forget: (scenario) => call("DELETE", `/scenarios/${sidOf(scenario)}`),
    history: (scenario, repoId, { branch } = {}) => call("GET", `${repoPath(scenario, repoId)}/history${branch ? `?branch=${encodeURIComponent(branch)}` : ""}`),
    push(scenario, repoId, { branch, files = {}, renames = {}, message } = {}) {
      if (!files || typeof files !== "object" || Array.isArray(files)) throw new TypeError("githubFake.push: files is {path: Buffer | string | null}");
      if (!renames || typeof renames !== "object" || Array.isArray(renames) || !Object.values(renames).every((v) => typeof v === "string")) throw new TypeError("githubFake.push: renames is {from: to}");
      const encoded = Object.fromEntries(Object.entries(files).map(([p, v]) => [p, v === null ? null : Buffer.from(v).toString("base64")]));
      return call("POST", `${repoPath(scenario, repoId)}/push`, { branch, files: encoded, renames, message });
    },
    seed(scenario, repoId, { branch, files = {}, message } = {}) {
      if (!files || typeof files !== "object" || Array.isArray(files) || Object.values(files).some((v) => v === null)) throw new TypeError("githubFake.seed: files is {path: Buffer | string}");
      const encoded = Object.fromEntries(Object.entries(files).map(([p, v]) => [p, Buffer.from(v).toString("base64")]));
      return call("POST", `${repoPath(scenario, repoId)}/push`, { branch, files: encoded, message, seed: true });
    },
    deleteBranch(scenario, repoId, { branch } = {}) {
      if (typeof branch !== "string" || branch === "") throw new TypeError("githubFake.deleteBranch: branch is a branch's name");
      return call("DELETE", `${repoPath(scenario, repoId)}/branches/${encodeURIComponent(branch)}`);
    },
    protect: (scenario, repoId, { branch, refuse, flag, rules } = {}) => call("PUT", `${repoPath(scenario, repoId)}/protection`, { branch, refuse, flag, rules }),
    statuses: (scenario, repoId) => call("GET", `${repoPath(scenario, repoId)}/statuses`),
    pulls: (scenario, repoId) => call("GET", `${repoPath(scenario, repoId)}/pulls`),
    mergePull(scenario, repoId, n, { method = "merge", files = {} } = {}) {
      if (!Number.isSafeInteger(n) || n <= 0) throw new TypeError("githubFake.mergePull: a pull request's number");
      if (!files || typeof files !== "object" || Array.isArray(files)) throw new TypeError("githubFake.mergePull: files is {path: Buffer | string | null}");
      const encoded = Object.fromEntries(Object.entries(files).map(([p, v]) => [p, v === null ? null : Buffer.from(v).toString("base64")]));
      return call("POST", `${repoPath(scenario, repoId)}/pulls/${n}/merge`, { method, files: encoded });
    },
    closePull(scenario, repoId, n) {
      if (!Number.isSafeInteger(n) || n <= 0) throw new TypeError("githubFake.closePull: a pull request's number");
      return call("POST", `${repoPath(scenario, repoId)}/pulls/${n}/close`, {});
    },
    updateBranch(scenario, repoId, n, { files = {} } = {}) {
      if (!Number.isSafeInteger(n) || n <= 0) throw new TypeError("githubFake.updateBranch: a pull request's number");
      if (!files || typeof files !== "object" || Array.isArray(files)) throw new TypeError("githubFake.updateBranch: files is {path: Buffer | string | null}");
      const encoded = Object.fromEntries(Object.entries(files).map(([p, v]) => [p, v === null ? null : Buffer.from(v).toString("base64")]));
      return call("POST", `${repoPath(scenario, repoId)}/pulls/${n}/update`, { files: encoded });
    },
    webhookSecret() {
      const dir = target.stack?.treeDir;
      if (!dir) throw fakeError("E2E_CAPABILITY", `stack ${target.runId} names no tree`);
      return readGithubFakeConfig(join(dir, GITHUB_FAKE_CONFIG_IN_TREE)).webhookSecret;
    },
  };
}

/**
 * A file's bytes in a history (githubFake.history): at the head, or at the
 * commit `at` names. A Buffer, or null when the commit holds no such file or
 * its blob has no bytes (a scenario's own files have none).
 */
export function historyFile(hist, path, { at = null } = {}) {
  const c = at === null ? hist?.commits?.[0] : hist?.commits?.find((x) => x.sha === at);
  if (!c) throw new Error(`historyFile: no commit ${at ?? "at the head"}`);
  const sha = c.files?.[path];
  const b64 = sha ? hist.blobs?.[sha] : undefined;
  return typeof b64 === "string" ? Buffer.from(b64, "base64") : null;
}

/** The commits of a history made after `since` (a commit sha), newest first; all of them when `since` is not among them. */
export function commitsSince(hist, since) {
  const at = (hist?.commits ?? []).findIndex((c) => c.sha === since);
  return at < 0 ? [...(hist?.commits ?? [])] : hist.commits.slice(0, at);
}

/** The marker's `conn` for a repository and branch: functions/src/lib/github/ids.ts connectionId, computed here so a case pins it. */
export function connectionIdOf(repoId, branch) {
  return createHash("sha256").update(`${repoId}\n${branch}`, "utf8").digest("hex");
}
