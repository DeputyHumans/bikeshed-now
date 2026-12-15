// SPDX-License-Identifier: Apache-2.0
// A programmable stand-in for GitHub's API, as a Transport that records what it was asked (SPEC §27).

// fakeGithub(options) -> { transport, requests, state, deleteBranch(repoId, branch) }
//
// `state` is plain data a test edits before and during a run:
//   users:         { [userToken]: { id, login } }
//   codes:         { [code]: userToken }                         what /login/oauth/access_token accepts
//   installations: [{ id, account }]                             what /user/installations lists
//   repos:         { [installationId]: [{ id, full_name, private, visibility, default_branch, permissions, archived }] }
//   branches:      { [repoId]: { [branch]: sha | { sha, tree } } }   a branch's commit, and the tree it holds (the commit's own sha when only that is given)
//   trees:         { [`${repoId}:${sha}`]: { tree: [{ path, type, sha }], truncated } }   full recursive listings; without ?recursive=1 only top-level entries are served.
//                  A directory in one is served by the sha its listing gives it, from that directory down, as GitHub serves every tree it names.
//                  `truncated: true` truncates a recursive listing of the tree and of every directory in it; a list of directory paths
//                  (`""` the tree itself) truncates only those
//   blobs:         { [`${repoId}:${sha}`]: base64 }       what POST git/blobs stored
//   commits:       { [`${repoId}:${sha}`]: { message, tree, parents, authorSent, committerSent } }   what POST git/commits stored; seed the head's own to give it a message
//   history:       { [repoId]: { [branch]: [message, ...] } }   subjects below the last known commit, newest first, for GET commits
//   statuses:      { [repoId]: { [sha]: [{ state, description, context, target_url }, ...] } }   every commit status GitHub took, oldest first,
//                  `target_url` null when none was sent
//   protected:     { [repoId]: { [branch]: message } }    PATCH git/refs/heads/{branch} answers 422 with that message and the head stays
//   ruled:         { [repoId]: { [branch]: [rule, ...] } }   what GET rules/branches/{branch} lists; a branch with none answers []
//                  (and so does a name with no branch: GitHub answers the rules a branch of that name would have)
//   empty:         { [repoId]: true }                     a repository with no commit yet, as GitHub makes one: it lists no branches, a branch by name is
//                  404, and git/... and commits are 409 "Git Repository is empty." until PUT contents makes its first commit
//   guarded:       { [repoId]: { [branch]: true } }       the `protected` flag GET branches/{branch} shows
//   renames:       { [`${repoId}:${commitSha}`]: { [fromPath]: toPath } }   what a commit declares renamed, for compare to say so beside the moves it finds itself
//   tokenLife:     ms an installation token lives (default one hour)
//   fail:          { [pathPrefix]: status | { status, headers, body } | () => response }   checked by prefix, first match wins
//   perPage:       when set, lists are served that many at a time with a Link header; otherwise as GitHub does, `per_page` at a
//                  time (at most 100), and 30 when the request names none
// Branches and trees are served at /repos/{owner}/{repo}/... (owner and repo found through a repo's full_name) and at /repositories/{id}/...
// `/repositories/{id}` asked with an installation's token answers 401 once that installation is gone, and 404 for a repository it does not hold.
// `/repos/{owner}/{repo}/installation` answers only the App's own JWT (401 to anything else): the installation in `installations`
// whose `repos` hold that repository, or 404.
// `requests` holds { method, url, path, headers, body, json } for every call, in order.
// The Git Data API writes, served at the same two kinds of address:
//   POST  git/blobs   {content, encoding: utf-8|base64}                       -> 201 {sha}, named by git's formula
//   POST  git/trees   {base_tree?, tree: [{path, mode, type, sha?|content?}]}  -> 201 {sha}; `sha: null` deletes and a missing path is 422, so is both sha and content
//   POST  git/commits {message, tree, parents, author?, committer?}            -> 201 {sha}; each one a commit of its own, as GitHub dates every
//                                                                                 commit it makes, so the same tree, parents and message asked again
//                                                                                 is another commit
//   PATCH git/refs/heads/{branch} {sha, force}                                 -> 200, or 422 when the commit does not descend from the head (force off) or the branch is protected
//   POST  statuses/{sha} {state, description?, context?, target_url?}         -> 201, kept in `statuses`; 422 for a sha that is no commit, a state GitHub
//                                                                                 doesn't know, or a description over 140 characters, as GitHub refuses each
//   GET   git/blobs/{sha}   with Accept application/vnd.github.raw+json -> 200, the bytes as `bytes`, and `body` empty; without it, {sha, content (base64), encoding}; 404 when no blob has the sha
//   GET   compare/{base}...{head}   (a sha or a branch)  -> {status: ahead|identical when head descends from base, otherwise diverged, files: [{filename, status, previous_filename?}]}, files by name;
//                                   a path that left and another that arrived with the same blob sha in one range is `renamed`, as is a declared rename; 404 for a ref it does not know
//   GET   branches?per_page=&page=               -> [{name, commit: {sha}, protected}] by name, paged
//   PUT   contents/{path} {message, content (base64), branch?} -> 201, the file added by a commit on the branch (the default one when none
//                                                    is named): the only write an empty repository takes, and it makes the branch; 422 for a path already there
//   GET   commits?sha=&per_page=                                               -> [{sha, commit: {message}}], newest first
//   POST  git/refs {ref: refs/heads/<b>, sha}   -> 201; 422 "Reference already exists", or for a sha that is no commit
//   DELETE git/refs/heads/{b}                    -> 204; 422 when the branch is gone. An open pull request whose head it was is closed, unmerged
//   GET   pulls?state=&base=&head=owner:branch   -> open (the default), closed or all, paged; each {number, state, merged_at, closed_at, head: {ref, sha}, base: {ref}, html_url, title, body}
//   GET   pulls/{n}                              -> the same, with `merged`; 404 for none
//   GET   pulls/{n}/files                        -> paged [{filename, status, previous_filename?}]: the pull request's own diff, its head
//                                                    against its merge base with the base branch (all parents walked), the one kept at its merge once merged
//   POST  pulls {title, head, base, body}        -> 201; 422 for a branch it does not know, when a pull request is open for that head, or
//                                                    "No commits between" when the head holds no commit the base doesn't
//   GET   git/commits/{sha}                      -> {sha, tree: {sha}, parents: [{sha}]}; 404 for a sha that is no commit
//   PATCH pulls/{n} {state: closed|open, base?}  -> 200; a merged one stays closed; `base` retargets an open one onto a branch the
//                                                    repository has, 422 for a branch it doesn't or a closed pull request
//   POST  issues/{n}/labels {labels}             -> 200 the labels; POST issues/{n}/comments {body} -> 201
//   POST  pulls/{n}/requested_reviewers {reviewers} -> 201; 422 for a login `collaborators` ({ [repoId]: [login] }, when set) does not list
// `gh.updateBranch(repoId, n, {files?})` is a person pressing Update branch: the base merged into the pull request's branch, two parents.
// `pulls` is { [repoId]: [pull] } with a `number` counter per repository; `gh.mergePull(repoId, n, {method, files?})`, `gh.closePull(repoId, n)` and
// `gh.reopenPull(repoId, n)` act as the person on GitHub who merges, closes or reopens one, closing it at `now()` (an option; the real
// clock without it): a merge makes the base branch's new head, and `files` ({ path: text|null }) stands for what a resolution put
// where both sides changed a path, which is otherwise refused; a resolution for a path in no conflict is refused too. A path one side
// renamed and the other changed in place is merged where it went, as git's rename detection merges it.
// A branch moves to the commit and its tree, so `branches/{b}` and `git/trees/{sha}?recursive=1` show the result. A tree is stored as flat blob paths, and listed as GitHub lists one: a `type: "tree"` entry (mode 040000) for every directory, so a directory is gone when its last file is.
// Tree and commit shas are not real git hashes, though each is as long as the format's; only `blobSha` is.
// A request the fake does not know answers 404.

const crypto = require("node:crypto");

// How the repository names its objects: `objectFormat` among the options, else BIKESHED_TEST_GIT_FORMAT, which runs a whole suite
// against a SHA-256 repository (`npm run test:github:sha256`), else SHA-1, git's default. Every name the fake makes is in it.
const FORMAT = process.env.BIKESHED_TEST_GIT_FORMAT === "sha256" ? "sha256" : "sha1";
let format = FORMAT;
const hash = () => crypto.createHash(format);

// Git's name for a blob, written out here and not imported, so the fake and the code under test cannot be wrong together.
const blobSha = (bytes) => hash().update(`blob ${bytes.length}\0`).update(bytes).digest("hex");

// A listing's entries with a directory entry for every ancestor of a path that has none, as GitHub's has. A directory's sha stands for
// what is in it, by name, a folder in it by its own sha, as git names a tree by what it holds: a folder and its only folder never
// share one, and two folders holding the same files do. Each is made once, the deepest first, so a deep tree costs what it holds.
function withDirs(entries) {
  const have = new Set(entries.map((e) => e.path));
  const dirs = new Map([["", []]]);
  const within = (path) => {
    const at = path.lastIndexOf("/");
    return [at < 0 ? "" : path.slice(0, at), path.slice(at + 1)];
  };
  for (const e of entries) {
    if (e.type === "tree") continue;
    const [dir, name] = within(e.path);
    for (let d = dir; !dirs.has(d); [d] = within(d)) dirs.set(d, []);
    dirs.get(dir).push(`${name} ${e.sha}`);
  }
  const made = [];
  for (const path of [...dirs.keys()].sort((a, b) => b.length - a.length)) {
    if (path === "") continue;
    const sha = hash().update(`dir\n${dirs.get(path).sort().join("\n")}`).digest("hex");
    const [dir, name] = within(path);
    dirs.get(dir).push(`${name}/ ${sha}`);
    if (!have.has(path)) made.push({ path, mode: "040000", type: "tree", sha });
  }
  return [...entries, ...made].sort((x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0));
}

function fakeGithub(options = {}) {
  format = options.objectFormat === "sha256" || options.objectFormat === "sha1" ? options.objectFormat : FORMAT;
  const state = {
    users: {},
    codes: {},
    installations: [],
    repos: {},
    branches: {},
    trees: {},
    blobs: {},
    commits: {},
    renames: {},
    history: {},
    statuses: {},
    protected: {},
    ruled: {},
    guarded: {},
    empty: {},
    pulls: {},
    collaborators: {},
    tokenLife: 60 * 60 * 1000,
    fail: {},
    perPage: 0,
    ...options,
  };
  const requests = [];
  let minted = 0;

  const json = (status, body, headers = {}) => ({ status, headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

  function paged(items, key, url, headers) {
    const u = new URL(url);
    const page = Number(u.searchParams.get("page") || 1);
    const asked = Number(u.searchParams.get("per_page"));
    const size = state.perPage || (Number.isInteger(asked) && asked > 0 ? Math.min(asked, 100) : 30);
    const slice = items.slice((page - 1) * size, page * size);
    const out = { ...headers };
    if (page * size < items.length) {
      const next = new URL(url);
      next.searchParams.set("page", String(page + 1));
      out.link = `<${next.toString()}>; rel="next"`;
    }
    return json(200, key ? { total_count: items.length, [key]: slice } : slice, out);
  }

  async function transport(req) {
    const url = new URL(req.url);
    const path = url.pathname + url.search;
    let parsed;
    try { parsed = req.body ? JSON.parse(req.body) : undefined; } catch { parsed = undefined; }
    requests.push({ method: req.method, url: req.url, path, headers: { ...req.headers }, body: req.body, json: parsed });

    for (const prefix of Object.keys(state.fail)) {
      if (!path.startsWith(prefix)) continue;
      const f = state.fail[prefix];
      if (typeof f === "function") return f(req);
      if (typeof f === "number") return json(f, { message: `injected ${f}` });
      return { status: f.status, headers: f.headers || {}, body: f.body ?? JSON.stringify({ message: `injected ${f.status}` }) };
    }

    const bearer = (req.headers.Authorization || "").replace(/^Bearer /, "");
    let m;
    if (req.method === "POST" && url.pathname === "/login/oauth/access_token") {
      const form = new URLSearchParams(req.body || "");
      const token = state.codes[form.get("code")];
      // GitHub answers 200 whether or not the code was good.
      return json(200, token ? { access_token: token, token_type: "bearer" } : { error: "bad_verification_code", error_description: "The code passed is incorrect or expired." });
    }
    if (req.method === "POST" && (m = /^\/app\/installations\/(\d+)\/access_tokens$/.exec(url.pathname))) {
      if (!state.installations.some((i) => String(i.id) === m[1])) return json(404, { message: "Not Found" });
      const ids = parsed?.repository_ids || [];
      const known = (state.repos[m[1]] || []).map((r) => r.id);
      if (ids.some((id) => !known.includes(id))) return json(422, { message: "Validation Failed" });
      minted += 1;
      return json(201, { token: `ghs_fake_${m[1]}_${minted}`, expires_at: new Date(Date.now() + state.tokenLife).toISOString(), permissions: parsed?.permissions, repository_selection: "selected" });
    }
    const gitWrite = (req.method === "POST" || req.method === "PATCH" || req.method === "PUT" || req.method === "DELETE") && /^\/(repos\/[^/]+\/[^/]+|repositories\/\d+)\//.test(url.pathname);
    if (req.method !== "GET" && !gitWrite) return json(404, { message: "Not Found" });

    if (url.pathname === "/user") {
      const u = state.users[bearer];
      return u ? json(200, u) : json(401, { message: "Bad credentials" });
    }
    if (url.pathname === "/user/installations") {
      if (!state.users[bearer]) return json(401, { message: "Bad credentials" });
      return paged(state.installations, "installations", req.url);
    }
    if ((m = /^\/user\/installations\/(\d+)\/repositories$/.exec(url.pathname))) {
      if (!state.users[bearer]) return json(401, { message: "Bad credentials" });
      return paged(state.repos[m[1]] || [], "repositories", req.url);
    }
    if (url.pathname === "/installation/repositories") {
      const mine = bearer.match(/^ghs_fake_(\d+)_/);
      if (!mine) return json(401, { message: "Bad credentials" });
      return paged(state.repos[mine[1]] || [], "repositories", req.url);
    }
    if ((m = /^\/repositories\/(\d+)$/.exec(url.pathname))) {
      const inst = bearer.match(/^ghs_fake_(\d+)_/);
      if (inst) {
        // An installation's token dies with the installation, and sees only that installation's repositories.
        if (!state.installations.some((i) => String(i.id) === inst[1])) return json(401, { message: "Bad credentials" });
        const repo = (state.repos[inst[1]] || []).find((r) => String(r.id) === m[1]);
        return repo ? json(200, repo) : json(404, { message: "Not Found" });
      }
      const all = Object.values(state.repos).flat();
      const repo = all.find((r) => String(r.id) === m[1]);
      return repo ? json(200, repo) : json(404, { message: "Not Found" });
    }
    if ((m = /^\/repos\/([^/]+)\/([^/]+)\/installation$/.exec(url.pathname))) {
      // As the App itself: a JWT, never an installation's token or a person's.
      if (bearer.split(".").length !== 3) return json(401, { message: "A JSON web token could not be decoded" });
      const fullName = `${decodeURIComponent(m[1])}/${decodeURIComponent(m[2])}`;
      const holder = state.installations.find((i) => (state.repos[i.id] || []).some((r) => r.full_name === fullName));
      return holder ? json(200, { id: holder.id, account: holder.account, app_id: 1, target_type: "Organization" }) : json(404, { message: "Not Found" });
    }
    // GitHub serves a repository's branches and trees by name or by id; so does the fake.
    let repoId = null;
    let rest = null;
    if ((m = /^\/repositories\/(\d+)\/(.+)$/.exec(url.pathname))) { repoId = m[1]; rest = m[2]; }
    else if ((m = /^\/repos\/([^/]+)\/([^/]+)\/(.+)$/.exec(url.pathname))) {
      const found = Object.values(state.repos).flat().find((r) => r.full_name === `${m[1]}/${m[2]}`);
      if (!found) return json(404, { message: "Not Found" });
      repoId = String(found.id);
      rest = m[3];
    }
    if (repoId && state.empty[repoId] && /^(git\/|commits\b)/.test(rest)) return json(409, { message: "Git Repository is empty." });
    if (repoId && gitWrite) return gitData(req.method, repoId, rest, parsed);
    if (req.method !== "GET") return json(404, { message: "Not Found" });
    if (repoId && (m = /^rules\/branches\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      return json(200, state.ruled[repoId]?.[name] ?? []);
    }
    if (repoId && rest === "branches") {
      const names = Object.keys(state.branches[repoId] || {}).sort();
      return paged(names.map((name) => ({ name, commit: { sha: headOf(repoId, name).sha }, protected: state.guarded[repoId]?.[name] === true })), null, req.url);
    }
    if (repoId && (m = /^branches\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      const b = state.branches[repoId]?.[name];
      const sha = typeof b === "string" ? b : b?.sha;
      const tree = typeof b === "string" ? b : b?.tree;
      return sha ? json(200, { name, protected: state.guarded[repoId]?.[name] === true, commit: { sha, commit: { tree: { sha: tree } } } }) : json(404, { message: "Branch not found" });
    }
    if (repoId && (m = /^git\/trees\/([^/]+)$/.exec(rest))) {
      const t = treeBySha(repoId, m[1]);
      if (!t) return json(404, { message: "Not Found" });
      const recursive = url.searchParams.get("recursive") === "1";
      const tree = recursive ? t.all : t.all.filter((e) => !e.path.includes("/"));
      return json(200, { sha: m[1], tree, truncated: recursive && t.truncated });
    }
    if (repoId && rest === "commits") return commitList(repoId, url);
    if (repoId && (m = /^git\/commits\/([^/]+)$/.exec(rest))) {
      const sha = decodeURIComponent(m[1]);
      const c = state.commits[`${repoId}:${sha}`];
      const held = c ? null : Object.values(state.branches[repoId] || {}).map((br) => (typeof br === "string" ? { sha: br, tree: br } : br)).find((br) => br.sha === sha);
      if (!c && !held) return json(404, { message: "Not Found" });
      return json(200, { sha, tree: { sha: c ? c.tree : held.tree }, parents: (c?.parents ?? []).map((p) => ({ sha: p })), message: c?.message ?? "" });
    }
    if (repoId && rest === "pulls") return pullList(repoId, url, req.url);
    if (repoId && (m = /^pulls\/(\d+)$/.exec(rest))) {
      const pull = pullOf(repoId, Number(m[1]));
      return pull ? json(200, pullView(repoId, pull, true)) : json(404, { message: "Not Found" });
    }
    if (repoId && (m = /^pulls\/(\d+)\/files$/.exec(rest))) {
      const pull = pullOf(repoId, Number(m[1]));
      return pull ? pullFiles(repoId, pull, req.url) : json(404, { message: "Not Found" });
    }
    if (repoId && (m = /^git\/blobs\/([^/]+)$/.exec(rest))) {
      const stored = state.blobs[`${repoId}:${m[1]}`];
      if (stored === undefined) return json(404, { message: "Not Found" });
      const bytes = Buffer.from(stored, "base64");
      if (/\braw\b/.test(req.headers.Accept || "")) return { status: 200, headers: { "content-type": "application/vnd.github.raw+json" }, body: "", bytes };
      return json(200, { sha: m[1], size: bytes.length, encoding: "base64", content: stored });
    }
    if (repoId && (m = /^compare\/(.+)\.\.\.(.+)$/.exec(rest))) return compare(repoId, decodeURIComponent(m[1]), decodeURIComponent(m[2]));
    return json(404, { message: "Not Found" });
  }

  /** Does a stored tree's `truncated` cut a recursive listing of its directory `dir` (`""` for itself). */
  const cuts = (flag, dir) => flag === true || (Array.isArray(flag) && flag.includes(dir));

  /** A tree by its sha, listed in full: a stored one, or a directory inside one, its paths from that directory down. */
  function treeBySha(repoId, sha) {
    const stored = state.trees[`${repoId}:${sha}`];
    if (stored) return { all: withDirs(stored.tree), truncated: cuts(stored.truncated, "") };
    for (const [key, t] of Object.entries(state.trees)) {
      if (!key.startsWith(`${repoId}:`)) continue;
      const all = withDirs(t.tree);
      const dir = all.find((e) => e.type === "tree" && e.sha === sha);
      if (!dir) continue;
      const under = `${dir.path}/`;
      return { all: all.filter((e) => e.path.startsWith(under)).map((e) => ({ ...e, path: e.path.slice(under.length) })), truncated: cuts(t.truncated, dir.path) };
    }
    return null;
  }

  const headOf = (repoId, name) => {
    const b = state.branches[repoId]?.[name];
    return typeof b === "string" ? { sha: b, tree: b } : b;
  };
  const invalid = (message) => json(422, { message });

  // Is `head` the commit, or one of its ancestors? Only a commit that is can move a branch off `head` without force.
  function descends(repoId, sha, head) {
    const seen = new Set();
    const todo = [sha];
    while (todo.length) {
      const cur = todo.pop();
      if (cur === head) return true;
      if (seen.has(cur)) continue;
      seen.add(cur);
      todo.push(...(state.commits[`${repoId}:${cur}`]?.parents || []));
    }
    return false;
  }

  // A ref the way compare takes one: a commit's sha, or a branch's name for its head.
  const commitOf = (repoId, ref) => (state.commits[`${repoId}:${ref}`] ? ref : headOf(repoId, ref)?.sha);
  // The files a commit holds, path to {sha, mode}. A branch head set without a commit record still has its tree.
  function filesAt(repoId, sha) {
    const tree = state.commits[`${repoId}:${sha}`]?.tree ?? Object.values(state.branches[repoId] || {}).map((b) => (typeof b === "string" ? { sha: b, tree: b } : b)).find((b) => b.sha === sha)?.tree;
    const listed = state.trees[`${repoId}:${tree}`]?.tree ?? [];
    return new Map(listed.filter((e) => e.type !== "tree").map((e) => [e.path, { sha: e.sha, mode: e.mode || "100644" }]));
  }

  function compare(repoId, baseRef, headRef) {
    const base = commitOf(repoId, baseRef);
    const head = commitOf(repoId, headRef);
    if (!base || !head) return json(404, { message: "Not Found" });
    const files = changes(repoId, base, head);
    const status = base === head ? "identical" : descends(repoId, head, base) ? "ahead" : "diverged";
    return json(200, { status, ahead_by: status === "ahead" ? 1 : 0, behind_by: 0, total_commits: status === "ahead" ? 1 : 0, files });
  }

  /** What changed from commit `base` to commit `head`, by name: each file added, removed, modified, or renamed. */
  function changes(repoId, base, head) {
    const before = filesAt(repoId, base);
    const after = filesAt(repoId, head);
    const declared = {};
    // Every declaration on the way from base to head counts, newest last.
    for (let sha = head, seen = new Set(); sha && sha !== base && !seen.has(sha); sha = state.commits[`${repoId}:${sha}`]?.parents[0]) {
      seen.add(sha);
      Object.assign(declared, { ...state.renames[`${repoId}:${sha}`], ...declared });
    }
    const added = [...after.keys()].filter((p) => !before.has(p)).sort();
    const removed = [...before.keys()].filter((p) => !after.has(p)).sort();
    const files = [];
    const moved = new Set();
    const arrivals = new Set();
    for (const from of removed) {
      const to = declared[from] !== undefined && added.includes(declared[from])
        ? declared[from]
        : added.find((p) => !arrivals.has(p) && after.get(p).sha === before.get(from).sha);
      if (to === undefined) continue;
      arrivals.add(to);
      moved.add(from);
      files.push({ filename: to, status: "renamed", previous_filename: from });
    }
    for (const p of added) if (!arrivals.has(p)) files.push({ filename: p, status: "added" });
    for (const p of removed) if (!moved.has(p)) files.push({ filename: p, status: "removed" });
    for (const [p, e] of after) if (before.has(p) && (before.get(p).sha !== e.sha || before.get(p).mode !== e.mode)) files.push({ filename: p, status: "modified" });
    files.sort((x, y) => (x.filename < y.filename ? -1 : x.filename > y.filename ? 1 : 0));
    return files;
  }

  /** Every commit `sha` reaches, itself first, nearest first, over all its parents, as git walks history. */
  function lineage(repoId, sha) {
    const order = [];
    const seen = new Set();
    for (let todo = [sha]; todo.length; ) {
      const next = [];
      for (const cur of todo) {
        if (!cur || seen.has(cur)) continue;
        seen.add(cur);
        order.push(cur);
        next.push(...(state.commits[`${repoId}:${cur}`]?.parents || []));
      }
      todo = next;
    }
    return order;
  }
  /** Where `head` left `base`: the nearest commit of head's history, over all parents, that base's holds; null for none. */
  function mergeBase(repoId, base, head) {
    const inBase = new Set(lineage(repoId, base));
    return lineage(repoId, head).find((c) => inBase.has(c)) ?? null;
  }

  function commitList(repoId, url) {
    const name = url.searchParams.get("sha");
    const head = headOf(repoId, name);
    if (!head) return json(404, { message: "Not Found" });
    const asked = Number(url.searchParams.get("per_page"));
    const size = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 100) : 30;
    const out = [];
    for (let sha = head.sha, seen = new Set(); sha && !seen.has(sha); ) {
      seen.add(sha);
      const c = state.commits[`${repoId}:${sha}`];
      if (!c) break;
      out.push({ sha, commit: { message: c.message } });
      sha = c.parents[0];
    }
    for (const message of state.history[repoId]?.[name] || []) out.push({ sha: null, commit: { message } });
    return json(200, out.slice(0, size));
  }


  // ---- pull requests
  const pullOf = (repoId, n) => (state.pulls[repoId] || []).find((p) => p.number === n);
  const repoName = (repoId) => Object.values(state.repos).flat().find((r) => String(r.id) === String(repoId))?.full_name ?? `unknown/${repoId}`;
  function pullView(repoId, p, detail) {
    const sha = p.state === "open" ? headOf(repoId, p.head)?.sha ?? p.sha : p.sha;
    return {
      number: p.number, state: p.state, title: p.title, body: p.body, merged_at: p.merged ? p.mergedAt : null, closed_at: p.state === "closed" ? p.closedAt ?? null : null, ...(detail ? { merged: p.merged } : {}),
      head: { ref: p.head, sha }, base: { ref: p.base }, html_url: `https://github.example/${repoName(repoId)}/pull/${p.number}`,
      labels: p.labels.map((name) => ({ name })),
    };
  }
  function pullList(repoId, url, full) {
    const want = url.searchParams.get("state") || "open";
    const base = url.searchParams.get("base");
    const head = url.searchParams.get("head");
    const items = (state.pulls[repoId] || [])
      .filter((p) => (want === "all" || p.state === want) && (!base || p.base === base) && (!head || `${repoName(repoId).split("/")[0]}:${p.head}` === head || p.head === head))
      .map((p) => pullView(repoId, p, false));
    return paged(items, null, full);
  }
  /** The pull request stops being open, as GitHub has it: with the head it had. */
  function closeIt(repoId, p, merged) {
    p.sha = headOf(repoId, p.head)?.sha ?? p.sha;
    p.state = "closed";
    p.merged = merged;
    p.closedAt = new Date(state.now ? state.now() : Date.now()).toISOString();
    if (merged) p.mergedAt = p.closedAt;
  }
  const treeSha = (tree) => hash().update(`tree\n${tree.map((e) => `${e.mode} ${e.path} ${e.sha}`).join("\n")}`).digest("hex");
  /** Someone merges the pull request on GitHub: the base branch's new head, which a test reads as the result. */
  function mergePull(repoId, n, { method = "merge", files = {} } = {}) {
    repoId = String(repoId);
    const p = pullOf(repoId, n);
    if (!p || p.state !== "open") throw new Error(`pull request ${n} is not open`);
    const baseHead = headOf(repoId, p.base);
    const prHead = headOf(repoId, p.head);
    // Where the branch left the base, over all parents, as git finds it: kept, so the pull request's files stay its own diff.
    const start = mergeBase(repoId, baseHead.sha, prHead.sha);
    const tree = merged(repoId, baseHead.sha, prHead.sha, start, files);
    const tsha = treeSha(tree);
    state.trees[`${repoId}:${tsha}`] = { tree };
    const parents = method === "merge" ? [baseHead.sha, prHead.sha] : [baseHead.sha];
    const message = method === "merge" ? `Merge pull request #${n} from ${p.head}` : `${p.title} (#${n})`;
    const sha = hash().update(`commit\n${tsha}\n${parents.join(",")}\n${message}`).digest("hex");
    state.commits[`${repoId}:${sha}`] = { message, tree: tsha, parents, authorSent: false, committerSent: false };
    state.branches[repoId][p.base] = { sha, tree: tsha };
    p.mergeBase = start;
    closeIt(repoId, p, true);
    return sha;
  }
  /**
   * Someone presses Update branch on GitHub: the base branch merged into the pull request's, a commit whose parents are the branch's
   * head and the base's, as GitHub makes it. `files` resolves a path both sides changed, as in a merge.
   */
  function updateBranch(repoId, n, { files = {} } = {}) {
    repoId = String(repoId);
    const p = pullOf(repoId, n);
    if (!p || p.state !== "open") throw new Error(`pull request ${n} is not open`);
    const baseHead = headOf(repoId, p.base);
    const prHead = headOf(repoId, p.head);
    const tree = merged(repoId, prHead.sha, baseHead.sha, mergeBase(repoId, baseHead.sha, prHead.sha), files);
    const tsha = treeSha(tree);
    state.trees[`${repoId}:${tsha}`] = { tree };
    const parents = [prHead.sha, baseHead.sha];
    const message = `Merge branch '${p.base}' into ${p.head}`;
    const sha = hash().update(`commit\n${tsha}\n${parents.join(",")}\n${message}`).digest("hex");
    state.commits[`${repoId}:${sha}`] = { message, tree: tsha, parents, authorSent: false, committerSent: false };
    state.branches[repoId][p.head] = { sha, tree: tsha };
    return sha;
  }
  /** The pull request's own diff, as GitHub lists its files: its head against where it left the base, the merge base kept once merged. */
  function pullFiles(repoId, p, url) {
    const head = p.state === "open" ? headOf(repoId, p.head)?.sha ?? p.sha : p.sha;
    const base = p.merged ? p.mergeBase : mergeBase(repoId, headOf(repoId, p.base)?.sha, head);
    const files = base && head ? changes(repoId, base, head).map(({ filename, status, previous_filename }) => ({ filename, status, ...(previous_filename ? { previous_filename } : {}) })) : [];
    return paged(files, null, url);
  }
  /**
   * Two commits' trees merged three ways from `start`: `ours` kept where only it changed, `theirs` where only it did. A path both
   * changed, each its own way, takes its resolution in `files`, text or null for none, and is otherwise refused with `conflict`; a
   * resolution for any other path is refused too, as GitHub resolves only what conflicts, so a test can't mean one it never applies.
   */
  function merged(repoId, ours, theirsSha, start, files) {
    const mine = filesAt(repoId, ours);
    const theirs = filesAt(repoId, theirsSha);
    const origin = start ? filesAt(repoId, start) : new Map();
    // A path one side renamed and the other changed in place: git follows the rename, so the change lands where the file went.
    for (const [side, other] of [[mine, theirs], [theirs, mine]]) {
      for (const [from, to] of renamedOn(repoId, side === mine ? ours : theirsSha, start, origin, side)) {
        if (!other.has(from) || other.has(to) || !origin.has(from)) continue;
        other.set(to, other.get(from));
        other.delete(from);
        origin.set(to, origin.get(from));
        origin.delete(from);
      }
    }
    const out = new Map();
    const resolved = new Set();
    for (const path of new Set([...mine.keys(), ...theirs.keys(), ...origin.keys()])) {
      const a = mine.get(path);
      const b = theirs.get(path);
      const o = origin.get(path);
      const same = (x, y) => x?.sha === y?.sha;
      let pick;
      if (same(a, b)) pick = a;
      else if (same(b, o)) pick = a;
      else if (same(a, o)) pick = b;
      else if (Object.hasOwn(files, path)) {
        resolved.add(path);
        const text = files[path];
        if (text === null) pick = undefined;
        else {
          const bytes = Buffer.from(text);
          const sha = blobSha(bytes);
          state.blobs[`${repoId}:${sha}`] = bytes.toString("base64");
          pick = { sha, mode: "100644" };
        }
      } else throw Object.assign(new Error(`${path} changed on both sides, and no resolution was given`), { conflict: path });
      if (pick) out.set(path, { path, mode: pick.mode, type: "blob", sha: pick.sha });
    }
    const idle = Object.keys(files).filter((path) => !resolved.has(path));
    if (idle.length > 0) throw new Error(`${idle.join(", ")} ${idle.length === 1 ? "is" : "are"} in no conflict, so no resolution applies`);
    return [...out.values()].sort((x, y) => (x.path < y.path ? -1 : 1));
  }
  /**
   * What one side of a merge renamed since `start`, from path to path: each file that left with one that arrived holding its bytes, or
   * that a commit on its first-parent history declared renamed (`renames`), as git's rename detection pairs them.
   */
  function renamedOn(repoId, head, start, origin, side) {
    const declared = {};
    for (let sha = head, seen = new Set(); sha && sha !== start && !seen.has(sha); sha = state.commits[`${repoId}:${sha}`]?.parents[0]) {
      seen.add(sha);
      Object.assign(declared, { ...state.renames[`${repoId}:${sha}`], ...declared });
    }
    const added = [...side.keys()].filter((p) => !origin.has(p));
    const out = [];
    const taken = new Set();
    for (const from of [...origin.keys()].filter((p) => !side.has(p)).sort()) {
      const to = declared[from] !== undefined && added.includes(declared[from]) ? declared[from] : added.find((p) => !taken.has(p) && side.get(p).sha === origin.get(from).sha);
      if (to === undefined || taken.has(to)) continue;
      taken.add(to);
      out.push([from, to]);
    }
    return out;
  }
  /** Someone closes the pull request on GitHub without merging it. */
  function closePull(repoId, n) {
    const p = pullOf(String(repoId), n);
    if (!p) throw new Error(`no pull request ${n}`);
    // GitHub cannot un-merge a pull request, so closing a closed one changes nothing.
    if (p.state === "open") closeIt(String(repoId), p, false);
  }
  /** Someone reopens a pull request closed unmerged, as GitHub allows while its head branch is there. */
  function reopenPull(repoId, n) {
    const p = pullOf(String(repoId), n);
    if (!p || p.state !== "closed" || p.merged) throw new Error(`pull request ${n} can't be reopened`);
    if (!headOf(String(repoId), p.head)) throw new Error(`pull request ${n}'s branch is gone`);
    p.state = "open";
    delete p.closedAt;
  }

  function pullWrite(method, repoId, rest, b) {
    let m;
    if (method === "POST" && rest === "git/refs") {
      const name = typeof b.ref === "string" && b.ref.startsWith("refs/heads/") ? b.ref.slice("refs/heads/".length) : "";
      if (!name || typeof b.sha !== "string") return invalid("ref is invalid");
      if (headOf(repoId, name)) return invalid("Reference already exists");
      const c = state.commits[`${repoId}:${b.sha}`];
      const held = Object.values(state.branches[repoId] || {}).map((br) => (typeof br === "string" ? { sha: br, tree: br } : br)).find((br) => br.sha === b.sha);
      if (!c && !held) return invalid("Object does not exist");
      (state.branches[repoId] ??= {})[name] = { sha: b.sha, tree: c ? c.tree : held.tree };
      return json(201, { ref: `refs/heads/${name}`, object: { sha: b.sha, type: "commit" } });
    }
    if (method === "DELETE" && (m = /^git\/refs\/heads\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      if (!headOf(repoId, name)) return invalid("Reference does not exist");
      deleteBranch(repoId, name);
      return { status: 204, headers: {}, body: "" };
    }
    if (method === "POST" && rest === "pulls") {
      if (typeof b.title !== "string" || !b.title || typeof b.head !== "string" || typeof b.base !== "string") return invalid("title, head and base are required");
      const head = b.head.includes(":") ? b.head.slice(b.head.indexOf(":") + 1) : b.head;
      if (!headOf(repoId, head)) return invalid("head is invalid");
      if (!headOf(repoId, b.base)) return invalid("base is invalid");
      if ((state.pulls[repoId] || []).some((p) => p.state === "open" && p.head === head)) return invalid(`A pull request already exists for ${repoName(repoId).split("/")[0]}:${head}.`);
      // A head the base already holds, its start included, has nothing to pull.
      if (descends(repoId, headOf(repoId, b.base).sha, headOf(repoId, head).sha)) return invalid(`No commits between ${b.base} and ${head}`);
      const list = (state.pulls[repoId] ??= []);
      const number = list.reduce((n, p) => Math.max(n, p.number), 0) + 1;
      const pull = { number, state: "open", merged: false, title: b.title, body: typeof b.body === "string" ? b.body : "", head, base: b.base, sha: headOf(repoId, head).sha, labels: [], comments: [], reviewers: [] };
      list.push(pull);
      return json(201, pullView(repoId, pull, true));
    }
    if (method === "PATCH" && (m = /^pulls\/(\d+)$/.exec(rest))) {
      const p = pullOf(repoId, Number(m[1]));
      if (!p) return json(404, { message: "Not Found" });
      if (b.state !== undefined && b.state !== "open" && b.state !== "closed") return invalid("state is invalid");
      // Retargeting, as Edit beside the title does: only while it is open, and only onto a branch the repository has.
      if (b.base !== undefined) {
        if (typeof b.base !== "string" || !headOf(repoId, b.base)) return invalid("Proposed base branch was not found");
        if (p.state !== "open") return invalid("Cannot change the base branch of a closed pull request.");
        p.base = b.base;
      }
      if (typeof b.title === "string") p.title = b.title;
      if (typeof b.body === "string") p.body = b.body;
      if (b.state === "closed" && p.state === "open") closeIt(repoId, p, false);
      else if (b.state === "open" && p.state === "closed") {
        if (p.merged) return invalid("Cannot reopen a merged pull request");
        if (!headOf(repoId, p.head)) return invalid("The head branch is gone");
        p.state = "open";
        delete p.closedAt;
      }
      return json(200, pullView(repoId, p, true));
    }
    if (method === "POST" && (m = /^issues\/(\d+)\/(labels|comments)$/.exec(rest))) {
      const p = pullOf(repoId, Number(m[1]));
      if (!p) return json(404, { message: "Not Found" });
      if (m[2] === "labels") {
        if (!Array.isArray(b.labels) || !b.labels.every((l) => typeof l === "string" && l)) return invalid("labels are invalid");
        for (const l of b.labels) if (!p.labels.includes(l)) p.labels.push(l);
        return json(200, p.labels.map((name) => ({ name })));
      }
      if (typeof b.body !== "string" || !b.body) return invalid("body is required");
      p.comments.push(b.body);
      return json(201, { id: p.comments.length, body: b.body });
    }
    if (method === "POST" && (m = /^pulls\/(\d+)\/requested_reviewers$/.exec(rest))) {
      const p = pullOf(repoId, Number(m[1]));
      if (!p) return json(404, { message: "Not Found" });
      if (!Array.isArray(b.reviewers) || !b.reviewers.every((l) => typeof l === "string" && l)) return invalid("reviewers are invalid");
      const known = state.collaborators[repoId];
      if (known && b.reviewers.some((l) => !known.includes(l))) return invalid("Reviews may only be requested from collaborators.");
      for (const l of b.reviewers) if (!p.reviewers.includes(l)) p.reviewers.push(l);
      return json(201, pullView(repoId, p, true));
    }
    return null;
  }

  function gitData(method, repoId, rest, body) {
    let m;
    const b = body && typeof body === "object" ? body : {};
    const wrote = pullWrite(method, repoId, rest, b);
    if (wrote) return wrote;
    if (method === "PUT" && (m = /^contents\/(.+)$/.exec(rest))) {
      const path = m[1].split("/").map(decodeURIComponent).join("/");
      if (typeof b.message !== "string" || typeof b.content !== "string") return invalid("message and content are required");
      const name = b.branch ?? Object.values(state.repos).flat().find((r) => String(r.id) === String(repoId))?.default_branch;
      const head = headOf(repoId, name);
      if (!head && !state.empty[repoId]) return json(404, { message: `Branch ${name} not found` });
      const held = head ? state.trees[`${repoId}:${head.tree}`].tree.filter((e) => e.type !== "tree") : [];
      if (held.some((e) => e.path === path)) return invalid('Invalid request.\n\n"sha" wasn\'t supplied.');
      const bytes = Buffer.from(b.content, "base64");
      const sha = blobSha(bytes);
      state.blobs[`${repoId}:${sha}`] = bytes.toString("base64");
      const tree = [...held, { path, mode: "100644", type: "blob", sha }].sort((x, y) => (x.path < y.path ? -1 : 1));
      const treeSha = hash().update(`tree\n${tree.map((e) => `${e.mode} ${e.path} ${e.sha}`).join("\n")}`).digest("hex");
      state.trees[`${repoId}:${treeSha}`] = { tree };
      state.made = (state.made ?? 0) + 1;
      const commit = hash().update(`commit\n${treeSha}\n${head?.sha ?? ""}\n${b.message}\n${state.made}`).digest("hex");
      state.commits[`${repoId}:${commit}`] = { message: b.message, tree: treeSha, parents: head ? [head.sha] : [], authorSent: "author" in b, committerSent: "committer" in b };
      (state.branches[repoId] ??= {})[name] = { sha: commit, tree: treeSha };
      delete state.empty[repoId];
      return json(201, { content: { path, sha }, commit: { sha: commit } });
    }
    if (method === "POST" && rest === "git/blobs") {
      if (typeof b.content !== "string") return invalid("content is required");
      if (b.encoding !== undefined && b.encoding !== "utf-8" && b.encoding !== "base64") return invalid("encoding is not supported");
      const bytes = b.encoding === "base64" ? Buffer.from(b.content, "base64") : Buffer.from(b.content, "utf8");
      const sha = blobSha(bytes);
      state.blobs[`${repoId}:${sha}`] = bytes.toString("base64");
      return json(201, { sha });
    }
    if (method === "POST" && rest === "git/trees") {
      if (!Array.isArray(b.tree)) return invalid("tree is required");
      const entries = new Map();
      if (b.base_tree !== undefined) {
        const base = state.trees[`${repoId}:${b.base_tree}`];
        if (!base) return invalid("base_tree does not exist");
        for (const e of base.tree) if (e.type !== "tree") entries.set(e.path, { mode: "100644", type: "blob", ...e });
      }
      const known = new Set(Object.keys(state.blobs).filter((k) => k.startsWith(`${repoId}:`)).map((k) => k.slice(repoId.length + 1)));
      for (const [k, t] of Object.entries(state.trees)) if (k.startsWith(`${repoId}:`)) for (const e of t.tree) known.add(e.sha);
      for (const e of b.tree) {
        if (!e || typeof e.path !== "string" || !e.path || e.path.startsWith("/") || e.path.endsWith("/")) return invalid("tree path is invalid");
        if (e.content !== undefined && "sha" in e) return invalid("use either sha or content, not both");
        if ("sha" in e && e.sha === null) {
          if (!entries.delete(e.path)) return invalid(`${e.path} does not exist and cannot be deleted`);
          continue;
        }
        let sha = e.sha;
        if (e.content !== undefined) {
          if (typeof e.content !== "string") return invalid("content must be a string");
          const bytes = Buffer.from(e.content, "utf8");
          sha = blobSha(bytes);
          state.blobs[`${repoId}:${sha}`] = bytes.toString("base64");
        } else if (typeof sha !== "string" || !known.has(sha)) return invalid(`${e.path} names a sha that does not exist`);
        entries.set(e.path, { path: e.path, mode: e.mode || "100644", type: e.type || "blob", sha });
      }
      const tree = [...entries.values()].map(({ path, mode, type, sha }) => ({ path, mode, type, sha })).sort((x, y) => (x.path < y.path ? -1 : 1));
      const sha = hash().update(`tree\n${tree.map((e) => `${e.mode} ${e.path} ${e.sha}`).join("\n")}`).digest("hex");
      state.trees[`${repoId}:${sha}`] = { tree };
      return json(201, { sha, tree });
    }
    if (method === "POST" && rest === "git/commits") {
      if (typeof b.message !== "string" || !Array.isArray(b.parents) || !state.trees[`${repoId}:${b.tree}`]) return invalid("a commit needs a message, a tree and parents");
      const parents = b.parents;
      const all = Object.keys(state.commits).filter((k) => k.startsWith(`${repoId}:`)).map((k) => k.slice(repoId.length + 1));
      for (const br of Object.keys(state.branches[repoId] || {})) all.push(headOf(repoId, br).sha);
      if (!parents.every((p) => all.includes(p))) return invalid("a parent does not exist");
      // GitHub dates each commit it makes, with no author or committer sent: a counter stands in for that time, so a commit asked for
      // again, the same tree on the same parents with the same message, is a new one, as a pull request opened again after a merge
      // commit took the first needs it to be.
      state.made = (state.made ?? 0) + 1;
      const sha = hash().update(`commit\n${b.tree}\n${parents.join(",")}\n${b.message}\n${state.made}`).digest("hex");
      state.commits[`${repoId}:${sha}`] = { message: b.message, tree: b.tree, parents, authorSent: "author" in b, committerSent: "committer" in b };
      return json(201, { sha, tree: { sha: b.tree }, parents: parents.map((p) => ({ sha: p })), message: b.message });
    }
    if (method === "POST" && (m = /^statuses\/([^/]+)$/.exec(rest))) {
      const sha = decodeURIComponent(m[1]);
      const known = state.commits[`${repoId}:${sha}`] || Object.values(state.branches[repoId] || {}).some((br) => (typeof br === "string" ? br : br.sha) === sha);
      if (!known) return invalid(`No commit found for SHA: ${sha}`);
      if (!["error", "failure", "pending", "success"].includes(b.state)) return invalid("state is not included in the list");
      if (b.description !== undefined && (typeof b.description !== "string" || [...b.description].length > 140)) return invalid("description is too long (maximum is 140 characters)");
      const kept = { state: b.state, description: b.description ?? null, context: b.context ?? "default", target_url: b.target_url ?? null };
      ((state.statuses[repoId] ??= {})[sha] ??= []).push(kept);
      return json(201, { id: Object.values(state.statuses[repoId]).flat().length, ...kept });
    }
    if (method === "PATCH" && (m = /^git\/refs\/heads\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      const head = headOf(repoId, name);
      if (!head) return json(404, { message: "Not Found" });
      const c = state.commits[`${repoId}:${b.sha}`];
      if (!c) return invalid("sha is not a commit");
      if (state.protected?.[repoId]?.[name] !== undefined) return invalid(state.protected[repoId][name]);
      if (!b.force && !descends(repoId, b.sha, head.sha)) return invalid("Update is not a fast forward");
      state.branches[repoId][name] = { sha: b.sha, tree: c.tree };
      return json(200, { ref: `refs/heads/${name}`, object: { sha: b.sha, type: "commit" } });
    }
    return json(404, { message: "Not Found" });
  }

  /** Take a branch away, as someone deleting it on GitHub does: its commits stay, and the name answers 404. */
  function deleteBranch(repoId, branch) {
    // GitHub closes a pull request whose head branch goes, and does not merge it.
    for (const p of state.pulls[repoId] || []) if (p.state === "open" && p.head === branch) closeIt(repoId, p, false);
    delete state.branches[repoId]?.[branch];
  }

  return { transport, requests, state, deleteBranch, mergePull, updateBranch, closePull, reopenPull };
}

module.exports = { fakeGithub };
