// SPDX-License-Identifier: Apache-2.0
// The canonical endpoint table: one row per Hosting route to a Cloud Function (SPEC §2).

/**
 * Why this file exists
 * --------------------
 * The same list of endpoints has to appear in four places: the Hosting rewrites
 * in `firebase.json`, the exports of `functions/src/index.ts`, the Vite dev
 * proxy, and whatever teardown deletes. In the original of this design those
 * four drifted badly — teardown deleted 2 of 14 functions because it was
 * written when there were two, and the dev proxy covered 2 of 14 for the same
 * reason. Both were silent: teardown reported success, and the dev proxy just
 * made half the app mysteriously not work in development.
 *
 * So the list lives here once. `functions/test/wiring.test.js` asserts that this
 * table, `firebase.json`, and the built function exports all agree, which means
 * a fifteenth endpoint cannot be added without teardown and the proxy learning
 * about it.
 */

/**
 * `match` decides how a request reaches the function, and it is not cosmetic.
 *
 *   exact   — the path and nothing beneath it. `/folder` is a POST endpoint AND
 *             `/folder/{id}` is a client route, so a prefix rule here would
 *             proxy folder deep-links to the emulator and silently break them.
 *   prefix  — the path and everything beneath it (`/content/{doc}/{ver}/...`).
 *   glob    — a Hosting glob, as written, where `*` is part of one segment
 *             (`/d/*.md`). Listed after the exact rows and BEFORE the prefix
 *             rows, because Hosting takes the first rewrite that matches and
 *             `/d/**` would otherwise swallow it.
 *
 * `devProxy: false` keeps a row out of the Vite dev proxy while Hosting still
 * rewrites it — for a function that serves a client route rather than an API.
 *
 * A function may have more than one row. `/thumb` is the `/draft` shape — an
 * exact POST that writes, a prefix that reads — except that its reads are
 * document bytes, so they go to `contentProxy`, the one path bytes take.
 * `functionNames()` lists each function once however many rows it has.
 */
export const ENDPOINTS = [
  { path: "/session", fn: "session", match: "exact" },
  // The address check an owner's typing waits on (SPEC §4): on a function
  // already warm, so it needs no instance of its own (ADR 0018).
  { path: "/address", fn: "session", match: "exact" },
  { path: "/config", fn: "appConfig", match: "exact" },
  { path: "/health", fn: "health", match: "exact" },
  { path: "/access", fn: "setAccess", match: "exact" },
  { path: "/publish", fn: "createDoc", match: "exact" },
  { path: "/media", fn: "createDoc", match: "exact" },
  // Restyling and a folder's design mint and decide like a publish (SPEC §25).
  { path: "/design", fn: "createDoc", match: "exact" },
  // The catalogue of templates and design systems, and using a template (SPEC §26).
  { path: "/template", fn: "createDoc", match: "exact" },
  { path: "/templates.md", fn: "createDoc", match: "exact" },
  { path: "/folder", fn: "createFolder", match: "exact" },
  { path: "/folder-access", fn: "setFolderAccess", match: "exact" },
  { path: "/organize", fn: "organize", match: "exact" },
  { path: "/purge", fn: "purgeTrash", match: "exact" },
  // Whether GitHub sync is on for the caller (SPEC §27).
  { path: "/github", fn: "github", match: "exact" },
  { path: "/github/callback", fn: "github", match: "exact" },
  { path: "/github/webhook", fn: "github", match: "exact" },
  { path: "/fork", fn: "forkDoc", match: "exact" },
  { path: "/trust", fn: "trustDoc", match: "exact" },
  { path: "/marking", fn: "setMarking", match: "exact" },
  { path: "/visibility", fn: "setVisibility", match: "exact" },
  { path: "/team", fn: "manageTeam", match: "exact" },
  { path: "/team-members", fn: "manageTeamMembers", match: "exact" },
  { path: "/tokens", fn: "manageTokens", match: "exact" },
  { path: "/view", fn: "recordView", match: "exact" },
  // The Activity panel's feed: a read on the function that records views, so
  // it needs no function, and no invoker grant, of its own.
  { path: "/activity", fn: "recordView", match: "exact" },
  // How each part was read, for the owner: the same function again (ADR 0062).
  { path: "/engagement", fn: "recordView", match: "exact" },
  { path: "/unlock", fn: "unlockDoc", match: "exact" },
  { path: "/draft", fn: "saveDraft", match: "exact" },
  { path: "/commit", fn: "commitVersion", match: "exact" },
  { path: "/suggestion", fn: "manageSuggestion", match: "exact" },
  { path: "/thumb", fn: "saveThumbs", match: "exact" },
  { path: "/mcp", fn: "mcp", match: "exact" },
  // Apps that connect by signing in (SPEC §23). Exact rows, never a
  // `/.well-known/**` prefix: the static `/.well-known/mcp.json` lives beside
  // them and must keep coming from Hosting, in production and in the dev proxy.
  { path: "/.well-known/oauth-protected-resource", fn: "oauth", match: "exact" },
  { path: "/.well-known/oauth-protected-resource/mcp", fn: "oauth", match: "exact" },
  { path: "/.well-known/oauth-authorization-server", fn: "oauth", match: "exact" },
  { path: "/.well-known/openid-configuration", fn: "oauth", match: "exact" },
  { path: "/oauth/register", fn: "oauth", match: "exact" },
  { path: "/oauth/token", fn: "oauth", match: "exact" },
  { path: "/oauth/consent", fn: "oauthConsent", match: "exact" },
  { path: "/sitemap.xml", fn: "sitemap", match: "exact" },
  // A document as an agent reads it, for an agent that has only an address
  // (SPEC §19, ADR 0030). Not a client route, so the dev proxy carries it.
  { path: "/d/*.md", fn: "docMarkdown", match: "glob" },
  { path: "/d/*/*.md", fn: "docMarkdown", match: "glob" },
  { path: "/verify", fn: "verifyEmail", match: "prefix" },
  { path: "/download", fn: "downloadBundle", match: "prefix" },
  { path: "/draft", fn: "getDraft", match: "prefix" },
  { path: "/content", fn: "contentProxy", match: "prefix" },
  { path: "/thumb", fn: "contentProxy", match: "prefix" },
  // This function serves a CLIENT ROUTE — the app shell, with the document's
  // own head spliced in for crawlers — so the Vite dev server must keep
  // serving its own shell for `/d/*`. `devProxy: false` keeps the row out of
  // the dev proxy while Hosting still rewrites it.
  { path: "/d", fn: "docShell", match: "prefix", devProxy: false },
  // A folder's page is a client route too, and its shell says the folder's
  // name to a pasted link when its link or public level opens it (SPEC §17).
  // `/folder` itself is the exact createFolder row above, which a prefix
  // glob does not match.
  { path: "/folder", fn: "docShell", match: "prefix", devProxy: false },
  // The embed page another site frames (SPEC §2 "GET /embed/…"). Not a
  // client route, but its template is built by Vite and the dev server has no
  // function to fill it, so it stays out of the dev proxy too: an embed is
  // checked on the emulators, where Hosting rewrites it.
  { path: "/embed", fn: "docShell", match: "prefix", devProxy: false },
  // The public galleries are client routes too, whose shells carry what Built
  // in holds as words a crawler can read (SPEC §26); the dev server keeps its own.
  { path: "/templates", fn: "docShell", match: "exact", devProxy: false },
  { path: "/designs", fn: "docShell", match: "exact", devProxy: false },
];

/**
 * Functions with no Hosting rewrite: Firestore triggers. `onCommentCreated`
 * sends comment notices; the three `record…Event` triggers write the change
 * log (SPEC §19, ADR 0016); `moveAccount` moves an account to the address
 * Google renamed it to (SPEC §14, ADR 0020); `githubDocEvents` and
 * `githubFolderWrites` turn changes inside a tree synced with GitHub into kicks,
 * and `githubReconcile` acts on each kick (SPEC §27).
 */
export const TRIGGERS = ["onCommentCreated", "recordVersionEvent", "recordThreadEvent", "recordCommentEvent", "moveAccount", "githubDocEvents", "githubFolderWrites", "githubReconcile"];

/**
 * Functions Cloud Scheduler calls, with no Hosting rewrite and no public
 * invoker: `purgeExpiredTrash` deletes forever what has been in the Trash for
 * 30 days (SPEC §4, ADR 0025), and `applyExpiries` makes private whatever has
 * passed its date (SPEC §17, ADR 0029). Deploying one needs the Cloud
 * Scheduler API and the deployer's scheduler role
 * (docs/operations/overview.md).
 */
export const SCHEDULED = ["purgeExpiredTrash", "applyExpiries"];

/** How often each runs, as SPEC §2's table names it. */
export const CADENCE = Object.freeze({ purgeExpiredTrash: "daily", applyExpiries: "hourly" });

/** Every deployed function name, in `firebase functions:delete` order. */
export function functionNames() {
  return [...new Set([...ENDPOINTS.map((e) => e.fn), ...TRIGGERS, ...SCHEDULED])];
}

/** The `source` string this row must have in firebase.json's rewrites. */
export function rewriteSource(endpoint) {
  return endpoint.match === "prefix" ? `${endpoint.path}/**` : endpoint.path;
}

/** Every rewrite, in the order firebase.json must list them (exact, then glob, then prefix). */
export function rewrites() {
  return [
    ...ENDPOINTS.filter((e) => e.match === "exact"),
    ...ENDPOINTS.filter((e) => e.match === "glob"),
    ...ENDPOINTS.filter((e) => e.match === "prefix"),
  ].map((e) => ({ source: rewriteSource(e), function: e.fn }));
}

/**
 * Vite dev-proxy keys. Exact endpoints get an ANCHORED regex so they cannot
 * swallow a client route that shares their prefix; prefix endpoints get a plain
 * string key, which Vite treats as a prefix match.
 *
 * Keep the anchored form even when no client route currently collides — the
 * collision arrives when someone adds a route, and by then the proxy failure
 * looks like a backend bug.
 */
export function viteProxyKeys() {
  const keys = [];
  for (const e of ENDPOINTS) {
    if (e.devProxy === false) continue;
    if (e.match === "prefix") {
      if (!keys.includes(e.path)) keys.push(e.path);
    } else {
      const escaped = e.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // A glob's `*` is the rest of one segment, as Hosting reads it.
      const pattern = e.match === "glob" ? escaped.replace(/\\\*/g, "[^/]+") : escaped;
      keys.push(`^${pattern}(\\?.*)?$`);
    }
  }
  return keys;
}
