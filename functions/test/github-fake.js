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
//   tokenLife:     ms an installation token lives (default one hour)
//   fail:          { [pathPrefix]: status | { status, headers, body } | () => response }   checked by prefix, first match wins
//   perPage:       when set, lists are served that many at a time with a Link header; otherwise as GitHub does, `per_page` at a
//                  time (at most 100), and 30 when the request names none
// Branches and trees are served at /repos/{owner}/{repo}/... (owner and repo found through a repo's full_name) and at /repositories/{id}/...
// `/repositories/{id}` asked with an installation's token answers 401 once that installation is gone, and 404 for a repository it does not hold.
// `/repos/{owner}/{repo}/installation` answers only the App's own JWT (401 to anything else): the installation in `installations`
// whose `repos` hold that repository, or 404.
// `requests` holds { method, url, path, headers, body, json } for every call, in order.
// A request the fake does not know answers 404.

function fakeGithub(options = {}) {
  const state = {
    users: {},
    codes: {},
    installations: [],
    repos: {},
    branches: {},
    trees: {},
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
    if (req.method !== "GET") return json(404, { message: "Not Found" });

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
    if (repoId && (m = /^branches\/(.+)$/.exec(rest))) {
      const name = decodeURIComponent(m[1]);
      const b = state.branches[repoId]?.[name];
      const sha = typeof b === "string" ? b : b?.sha;
      const tree = typeof b === "string" ? b : b?.tree;
      return sha ? json(200, { name, commit: { sha, commit: { tree: { sha: tree } } } }) : json(404, { message: "Branch not found" });
    }
    if (repoId && (m = /^git\/trees\/([^/]+)$/.exec(rest))) {
      const t = state.trees[`${repoId}:${m[1]}`];
      if (!t) return json(404, { message: "Not Found" });
      const recursive = url.searchParams.get("recursive") === "1";
      const tree = recursive ? t.tree : t.tree.filter((e) => !e.path.includes("/"));
      return json(200, { sha: m[1], tree, truncated: recursive && Boolean(t.truncated) });
    }
    return json(404, { message: "Not Found" });
  }

  return { transport, requests, state };
}

module.exports = { fakeGithub };
