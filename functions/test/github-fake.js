// SPDX-License-Identifier: Apache-2.0
// A programmable stand-in for GitHub's API, as a Transport that records what it was asked (SPEC §27).

// fakeGithub(options) -> { transport, requests, state }
//
// `state` is plain data a test edits before and during a run:
//   users:         { [userToken]: { id, login } }
//   codes:         { [code]: userToken }                         what /login/oauth/access_token accepts
//   installations: [{ id, account }]                             what /user/installations lists
//   repos:         { [installationId]: [{ id, full_name, private, visibility, default_branch, permissions, archived }] }
//   branches:      { [repoId]: { [branch]: sha | { sha, tree } } }   a branch's commit, and the tree it holds (the commit's own sha when only that is given)
//   trees:         { [`${repoId}:${sha}`]: { tree: [{ path, type, sha }], truncated } }   full recursive listings; without ?recursive=1 only top-level entries are served
//   blobs:         { [`${repoId}:${sha}`]: base64 }       what POST git/blobs stored
//   commits:       { [`${repoId}:${sha}`]: { message, tree, parents, authorSent, committerSent } }   what POST git/commits stored; seed the head's own to give it a message
//   history:       { [repoId]: { [branch]: [message, ...] } }   subjects below the last known commit, newest first, for GET commits
//   protected:     { [repoId]: { [branch]: message } }    PATCH git/refs/heads/{branch} answers 422 with that message and the head stays
//   ruled:         { [repoId]: { [branch]: [rule, ...] } }   what GET rules/branches/{branch} lists; a branch with none answers []
//   guarded:       { [repoId]: { [branch]: true } }       the `protected` flag GET branches/{branch} shows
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
//   POST  git/commits {message, tree, parents, author?, committer?}            -> 201 {sha}
//   PATCH git/refs/heads/{branch} {sha, force}                                 -> 200, or 422 when the commit does not descend from the head (force off) or the branch is protected
//   GET   commits?sha=&per_page=                                               -> [{sha, commit: {message}}], newest first
// A branch moves to the commit and its tree, so `branches/{b}` and `git/trees/{sha}?recursive=1` show the result. A tree is stored as flat blob paths, and listed as GitHub lists one: a `type: "tree"` entry (mode 040000) for every directory, so a directory is gone when its last file is.
// Tree and commit shas are not real git hashes; only `blobSha` is.
// A request the fake does not know answers 404.

const crypto = require("node:crypto");

// Git's name for a blob, written out here and not imported, so the fake and the code under test cannot be wrong together.
const blobSha = (bytes) => crypto.createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");

// A listing's entries with a directory entry for every ancestor of a path that has none, as GitHub's has. A directory's sha stands for what is under it.
function withDirs(entries) {
  const have = new Set(entries.map((e) => e.path));
  const dirs = new Map();
  for (const e of entries) {
    if (e.type === "tree") continue;
    const parts = e.path.split("/");
    for (let i = 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join("/");
      if (!have.has(d)) dirs.set(d, [...(dirs.get(d) || []), `${e.path} ${e.sha}`]);
    }
  }
  const made = [...dirs.entries()].map(([path, under]) => ({ path, mode: "040000", type: "tree", sha: crypto.createHash("sha1").update(`dir\n${under.join("\n")}`).digest("hex") }));
  return [...entries, ...made].sort((x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0));
}

function fakeGithub(options = {}) {
  const state = {
    users: {},
    codes: {},
    installations: [],
    repos: {},
    branches: {},
    trees: {},
    blobs: {},
    commits: {},
    history: {},
    protected: {},
    ruled: {},
    guarded: {},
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
    const gitWrite = (req.method === "POST" || req.method === "PATCH") && /^\/(repos\/[^/]+\/[^/]+|repositories\/\d+)\//.test(url.pathname);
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
    if (repoId && gitWrite) return gitData(req.method, repoId, rest, parsed);
    if (req.method !== "GET") return json(404, { message: "Not Found" });
    if (repoId && (m = /^rules\/branches\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      return state.branches[repoId]?.[name] ? json(200, state.ruled[repoId]?.[name] ?? []) : json(404, { message: "Branch not found" });
    }
    if (repoId && (m = /^branches\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      const b = state.branches[repoId]?.[name];
      const sha = typeof b === "string" ? b : b?.sha;
      const tree = typeof b === "string" ? b : b?.tree;
      return sha ? json(200, { name, protected: state.guarded[repoId]?.[name] === true, commit: { sha, commit: { tree: { sha: tree } } } }) : json(404, { message: "Branch not found" });
    }
    if (repoId && (m = /^git\/trees\/([^/]+)$/.exec(rest))) {
      const t = state.trees[`${repoId}:${m[1]}`];
      if (!t) return json(404, { message: "Not Found" });
      const recursive = url.searchParams.get("recursive") === "1";
      const all = withDirs(t.tree);
      const tree = recursive ? all : all.filter((e) => !e.path.includes("/"));
      return json(200, { sha: m[1], tree, truncated: recursive && Boolean(t.truncated) });
    }
    if (repoId && rest === "commits") return commitList(repoId, url);
    return json(404, { message: "Not Found" });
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

  function gitData(method, repoId, rest, body) {
    let m;
    const b = body && typeof body === "object" ? body : {};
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
      const sha = crypto.createHash("sha1").update(`tree\n${tree.map((e) => `${e.mode} ${e.path} ${e.sha}`).join("\n")}`).digest("hex");
      state.trees[`${repoId}:${sha}`] = { tree };
      return json(201, { sha, tree });
    }
    if (method === "POST" && rest === "git/commits") {
      if (typeof b.message !== "string" || !Array.isArray(b.parents) || !state.trees[`${repoId}:${b.tree}`]) return invalid("a commit needs a message, a tree and parents");
      const parents = b.parents;
      const all = Object.keys(state.commits).filter((k) => k.startsWith(`${repoId}:`)).map((k) => k.slice(repoId.length + 1));
      for (const br of Object.keys(state.branches[repoId] || {})) all.push(headOf(repoId, br).sha);
      if (!parents.every((p) => all.includes(p))) return invalid("a parent does not exist");
      const sha = crypto.createHash("sha1").update(`commit\n${b.tree}\n${parents.join(",")}\n${b.message}`).digest("hex");
      state.commits[`${repoId}:${sha}`] = { message: b.message, tree: b.tree, parents, authorSent: "author" in b, committerSent: "committer" in b };
      return json(201, { sha, tree: { sha: b.tree }, parents: parents.map((p) => ({ sha: p })), message: b.message });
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

  return { transport, requests, state };
}

module.exports = { fakeGithub };
