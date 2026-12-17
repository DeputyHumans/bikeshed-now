#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// The operator's GitHub App registration through GitHub's App Manifest flow (SPEC §27).

import http from "node:http";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { parse, fail } from "./lib/args.mjs";
import { getProjectId } from "./lib/firebase.mjs";
import { resolveMediaOrigin } from "./lib/media.mjs";

/** The three secrets the conversion fills, by the name each function binds them under. */
export const SECRETS = Object.freeze({ pem: "GITHUB_APP_PRIVATE_KEY", webhook_secret: "GITHUB_WEBHOOK_SECRET", client_secret: "GITHUB_CLIENT_SECRET" });

const PLACEHOLDER_REDIRECT = "http://127.0.0.1:<port>/done";

/**
 * What the App may do, and no more: it commits to a branch, opens and updates
 * pull requests, reports a status, and reads repository metadata. It is never
 * given `workflows`, which would let a synced document change CI, nor
 * `administration`, which would let it change a repository's settings.
 *
 * Private unless asked: only the account it is registered under can install
 * it. `isPublic` lets any account on GitHub install it, for a deployment
 * anybody can sign up to (ADR 0054).
 */
export function buildManifest({ origin, name, redirectUrl = PLACEHOLDER_REDIRECT, isPublic = false }) {
  let base;
  try { base = new URL(origin); } catch { throw new Error("origin must be an absolute URL such as https://example.com"); }
  if (!/^https?:$/.test(base.protocol)) throw new Error("origin must be an http or https URL");
  const root = base.origin;
  return {
    name,
    url: root,
    hook_attributes: { url: `${root}/github/webhook`, active: true },
    redirect_url: redirectUrl,
    callback_urls: [`${root}/github/callback`],
    // GitHub documents that request_oauth_on_install makes setup_url unavailable, so neither it nor
    // setup_on_update is set: the connect flow proves the installation through the user authorisation.
    request_oauth_on_install: true,
    public: isPublic,
    default_permissions: { contents: "write", pull_requests: "write", statuses: "write", metadata: "read" },
    // `installation` and `installation_repositories` are absent on purpose: every GitHub App is sent them
    // whatever it subscribes to, they are not selectable, and listing them risks a rejected manifest.
    default_events: ["push", "pull_request", "repository"],
  };
}

/** An unguessable value that ties GitHub's redirect to the run that asked for it. */
export function newState() {
  return randomBytes(24).toString("base64url");
}

export function conversionUrl(code) {
  return `https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`;
}

export function newAppUrl(org) {
  return org ? `https://github.com/organizations/${encodeURIComponent(org)}/settings/apps/new` : "https://github.com/settings/apps/new";
}

const escapeAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** One page whose form posts the manifest to GitHub as soon as it opens. */
export function registrationPage({ action, manifest, state }) {
  return `<!doctype html><meta charset="utf-8"><title>Register the GitHub App</title>
<form id="f" method="post" action="${escapeAttr(`${action}?state=${encodeURIComponent(state)}`)}">
<input type="hidden" name="manifest" value="${escapeAttr(JSON.stringify(manifest))}">
<noscript><button>Continue to GitHub</button></noscript></form>
<script>document.getElementById("f").submit()</script>`;
}

/** The secret goes in on stdin, never on a command line a process list could show. */
function addSecretVersion(name, value, { project, account }) {
  const res = spawnSync("gcloud", ["secrets", "versions", "add", name, "--data-file=-", `--project=${project}`, `--account=${account}`],
    { input: value, stdio: ["pipe", "ignore", "inherit"] });
  if (res.status !== 0) throw new Error(`could not write a new version of ${name}`);
}

/**
 * Write the three secrets one after another. The manifest code is single-use, so a failure part-way
 * cannot be retried: the error says what was stored, what was not, and what to do about it.
 */
export function storeSecrets(app, write) {
  const written = [];
  const names = Object.values(SECRETS);
  for (const [field, secret] of Object.entries(SECRETS)) {
    try {
      if (typeof app[field] !== "string" || !app[field]) throw new Error(`GitHub's answer had no ${field}`);
      write(secret, app[field]);
      written.push(secret);
    } catch (cause) {
      const missing = names.filter((n) => !written.includes(n));
      throw new Error(`${cause.message}. Written: ${written.join(", ") || "none"}. Not written: ${missing.join(", ")}. ` +
        "The manifest code is spent, so re-running will not recover them: either delete the App in GitHub's settings and run this again, " +
        "or add the missing versions by hand with gcloud secrets versions add (in GitHub's App settings, generate a new private key or client secret, or make a webhook secret yourself, with openssl rand -hex 32, and set it there).");
    }
  }
  return written;
}

async function convert(code, fetchImpl = fetch) {
  const res = await fetchImpl(conversionUrl(code), { method: "POST", headers: { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "bikeshed-operator" } });
  if (!res.ok) throw new Error(`GitHub refused the manifest code (${res.status})`);
  return res.json();
}

/** How long the local page waits for GitHub's redirect before it stops by itself. */
export const REGISTRATION_TIMEOUT_MS = 10 * 60 * 1000;

const minutes = (ms) => (ms >= 60_000 ? `${Math.round(ms / 60_000)} minutes` : `${ms} ms`);

/**
 * Serve the form on 127.0.0.1, wait for GitHub's redirect, convert its code once, store the secrets.
 * Resolves with the three public values.
 *
 * The page answers only a request whose Host is exactly its own address, `127.0.0.1:<port>`: a site the
 * operator happens to have open could otherwise point a name of its own at 127.0.0.1 (DNS rebinding) and
 * read the form, or finish the flow, through it. And it stops after `timeoutMs`, so a run nobody finishes
 * does not leave a port open on the operator's machine.
 */
export function register({ origin, name, org, isPublic = false, store, convertCode = convert, timeoutMs = REGISTRATION_TIMEOUT_MS, onListening = printAddress }) {
  const state = newState();
  return new Promise((resolve, reject) => {
    let manifest;
    let self;
    let timer;
    let settled = false;
    const stop = (settle, value) => {
      settled = true;
      clearTimeout(timer);
      server.close();
      server.closeIdleConnections();
      settle(value);
    };
    const server = http.createServer(async (req, res) => {
      if (req.headers.host !== self) {
        res.writeHead(400, { "content-type": "text/plain" }); res.end("This page answers only at the address the script printed.");
        return;
      }
      const url = new URL(req.url, `http://${self}`);
      if (url.pathname === "/") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        res.end(registrationPage({ action: newAppUrl(org), manifest, state }));
      } else if (url.pathname === "/done") {
        const code = url.searchParams.get("code");
        if (url.searchParams.get("state") !== state || !code) {
          res.writeHead(400, { "content-type": "text/plain" }); res.end("This redirect is not from the registration this run started.");
          return;
        }
        try {
          const app = await convertCode(code);
          // The timeout may have fired while GitHub was still answering; it promised nothing was stored.
          if (settled) { res.writeHead(503, { "content-type": "text/plain" }); res.end("This run had already stopped; nothing was stored."); return; }
          store(app);
          res.writeHead(200, { "content-type": "text/plain" }); res.end("The App is registered. You can close this tab.");
          stop(resolve, { id: app.id, clientId: app.client_id, slug: app.slug });
        } catch (error) {
          res.writeHead(500, { "content-type": "text/plain" }); res.end("Registration failed; see the terminal.");
          if (!settled) stop(reject, error);
        }
      } else { res.writeHead(404); res.end(); }
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      self = `127.0.0.1:${port}`;
      manifest = buildManifest({ origin, name, redirectUrl: `http://${self}/done`, isPublic });
      timer = setTimeout(() => {
        server.closeAllConnections();
        stop(reject, new Error(`No answer from GitHub within ${minutes(timeoutMs)}, so the local page has stopped and nothing was stored. ` +
          "Run the script again to start over; if you did create the App on GitHub meanwhile, delete it there first (its settings, \"Advanced\")."));
      }, timeoutMs);
      onListening(`http://${self}/`, timeoutMs);
    });
  });
}

function printAddress(url, timeoutMs) {
  console.log(`Open this address in a browser signed in to GitHub:\n\n  ${url}\n\nIt stops by itself after ${minutes(timeoutMs)}.\n`);
}

/** Said before anything is registered: GitHub lets a public App go private only while no other account has it. */
const PUBLIC_NOTE = "Any account on GitHub will be able to install this App. It can't be made private again once another account has installed it.";

function defaultName(origin) {
  return `Bikeshed ${new URL(origin).host}`.slice(0, 34);
}

async function main() {
  const { values } = parse({
    account: { type: "string" }, project: { type: "string" }, origin: { type: "string" }, name: { type: "string" }, org: { type: "string" },
    public: { type: "boolean", default: false }, "dry-run": { type: "boolean", default: false },
  }, {
    allowPositionals: false,
    usage: "github-app.mjs --dry-run [--origin <url>] [--org <login>] [--name <app name>] [--public]\n" +
      "github-app.mjs --account <email> --project <id> [--origin <url>] [--org <login>] [--name <app name>] [--public]\n\n" +
      "Registers this deployment's own GitHub App through GitHub's manifest flow and stores its private key, webhook secret and client secret as new versions of GITHUB_APP_PRIVATE_KEY, GITHUB_WEBHOOK_SECRET and GITHUB_CLIENT_SECRET. Prints the three BIKESHED_GITHUB_* lines; writes no file.\n\n" +
      "The App is private, so only the account it is registered under can install it. --public lets any account on GitHub install it.",
  });
  const dry = values["dry-run"];
  if (!dry && (!values.account || !values.project)) fail("a real run requires --account and --project (use --dry-run to preview)");
  const origin = values.origin ?? resolveMediaOrigin();
  if (!origin) fail("--origin <url> is required (the address the deployment is served from)");
  const name = values.name ?? defaultName(origin);
  if (dry) {
    console.log(`GitHub page the operator opens: ${newAppUrl(values.org)}`);
    console.log("It is reached through a one-shot form served on 127.0.0.1 during a real run.\n");
    console.log(JSON.stringify(buildManifest({ origin, name, isPublic: values.public }), null, 2));
    if (values.public) console.log(`\n${PUBLIC_NOTE}`);
    console.log("\nA real run then reads the redirect's code, exchanges it once at POST /app-manifests/{code}/conversions, and writes three secret versions.");
    return;
  }
  const project = getProjectId(values.project);
  const write = (secret, value) => addSecretVersion(secret, value, { project, account: values.account });
  if (values.public) console.log(`${PUBLIC_NOTE}\n`);
  const app = await register({ origin, name, org: values.org, isPublic: values.public, store: (registered) => storeSecrets(registered, write) });
  console.log("The App is registered and its three secrets are stored. Put these in functions/.env and in CI's PRODUCTION_FUNCTIONS_ENV:\n");
  console.log(`BIKESHED_GITHUB_APP_ID=${app.id}`);
  console.log(`BIKESHED_GITHUB_CLIENT_ID=${app.clientId}`);
  console.log(`BIKESHED_GITHUB_APP_SLUG=${app.slug}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(() => process.exit(0)).catch((error) => { console.error(`error: ${error.message}`); process.exit(1); });
}
