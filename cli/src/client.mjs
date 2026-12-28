// SPDX-License-Identifier: Apache-2.0
// The HTTP and MCP client the CLI is built on (SPEC §19).

import { closeSync, openSync, readFileSync, readSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { basename } from "node:path";

import { HOSTED_ORIGIN } from "./config.mjs";

/**
 * This package's version, from the package.json npm ships beside `src/`. Read
 * rather than written here, so `--version` and the client header cannot drift
 * from what was installed.
 */
export const VERSION = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;

export const CLIENT_NAME = `bikeshed-cli/${VERSION}`;

/**
 * Three surfaces, and the split is deliberate rather than untidy.
 *
 *   POST /publish   takes RAW BYTES, so it is the only way to send a .zip
 *                   bundle without base64-inflating it through JSON. It is
 *                   also the exact endpoint the browser uploader calls. With
 *                   `update=<id>` it revises that document instead, which is
 *                   how `update` sends a .zip.
 *   POST /mcp       is the API for everything else — list, read, update,
 *                   comments, reply — because those tools already exist and
 *                   adding a parallel REST surface would mean two
 *                   implementations of the same six operations.
 *   GET /content    the byte path a browser reads a document through. Only
 *                   `get` uses it, for a source get_document cut and for a
 *                   file --out saves; `get --all` reads GET /download, the
 *                   whole version as a .zip.
 *
 * All of them carry the same Bearer token, and provenance is stamped
 * server-side. The `X-Bikeshed-Client` and `X-Bikeshed-Agent` headers are
 * self-reported and are recorded as such: they are for a human reading an
 * activity feed, not for anything that makes a decision.
 */

function headers(token, extra = {}) {
  return {
    Authorization: `Bearer ${token}`,
    "X-Bikeshed-Client": CLIENT_NAME,
    ...(process.env.BIKESHED_AGENT ? { "X-Bikeshed-Agent": process.env.BIKESHED_AGENT } : {}),
    ...extra,
  };
}

/** A failure worth showing as it is. `status` is the HTTP answer's, and `code` a JSON-RPC error's. */
export class CliError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function readError(res, fallback) {
  try {
    const body = await res.json();
    if (body?.error) return body.error;
  } catch {
    /* keep the fallback */
  }
  return fallback;
}

/** Call one MCP tool and return its structured result. */
export async function callTool(origin, token, name, args = {}) {
  const res = await fetch(`${origin}/mcp`, {
    method: "POST",
    headers: headers(token, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });

  if (res.status === 401) {
    throw new CliError(
      "That token was not accepted. Run `bikeshed login` again, or check BIKESHED_ORIGIN.",
      { status: 401 },
    );
  }
  if (!res.ok) {
    throw new CliError(await readError(res, `The server returned ${res.status}.`));
  }

  const body = await res.json();
  if (body.error) throw new CliError(body.error.message, { code: body.error.code });

  const result = body.result;
  if (result?.isError) {
    // A tool failure arrives INSIDE the result rather than as a transport
    // error, because the protocol reserves transport errors for transport
    // problems — and the message is the part worth showing.
    throw new CliError(result.content?.[0]?.text ?? "That did not work.");
  }
  return result?.structuredContent ?? result;
}

/**
 * Upload a file as a NEW document, exactly as the browser uploader does — or,
 * with `update`, as a new version of that document, with `k` for an unlisted
 * one.
 */
export async function uploadFile(origin, token, path, options = {}) {
  return uploadBytes(origin, token, readFileSync(path), basename(path), options);
}

/**
 * The longest publish address the lists may make: Hosting answered one of
 * 8,041 characters with 431. Past it they ride on the body's first line.
 */
export const MAX_PUBLISH_ADDRESS = 4000;

/**
 * Upload bytes as if they were a file of that name: a page, or a `.zip` of a
 * folder. With `merge`, the zip holds loose files to lay over the current
 * version of `update`, each replacing the file of its name (SPEC §2). With
 * `template`, the page becomes the page of a document made from that template;
 * `space` publishes into Templates or Design systems; `design` dresses a new
 * document; `note` is the version's line in its history (SPEC §25, §26).
 */
export async function uploadBytes(origin, token, bytes, filename, { title, folder, id, update, k, base, merge, note, design, template, space, media = [], have = [] } = {}) {
  const params = new URLSearchParams({ filename });
  if (title) params.set("title", title);
  if (folder) params.set("folderId", folder);
  if (id) params.set("id", id);
  if (update) params.set("update", update);
  if (k) params.set("k", k);
  if (base) params.set("baseVersion", base);
  if (merge) params.set("merge", "1");
  if (note) params.set("note", note);
  if (design) params.set("design", design);
  if (template) params.set("template", template);
  if (space) params.set("space", space);
  // Large media sent through sessions, and files the document already stores
  // (SPEC §24): in the address, which every deployment reads, while they fit
  // in one, and otherwise on the body's first line, ahead of the bytes.
  const listed = new URLSearchParams(params);
  for (const stagingId of media) listed.append("media", stagingId);
  for (const kept of have) listed.append("have", kept);
  let body = bytes;
  let query = listed;
  if (`${origin}/publish?${listed}`.length > MAX_PUBLISH_ADDRESS) {
    params.set("lists", "body");
    query = params;
    body = Buffer.concat([Buffer.from(`${JSON.stringify({ media, have })}\n`), bytes]);
  }

  const res = await fetch(`${origin}/publish?${query}`, {
    method: "POST",
    headers: headers(token, { "Content-Type": "application/octet-stream" }),
    body,
  });

  if (res.status === 401) {
    throw new CliError("That token was not accepted. Run `bikeshed login` again.");
  }
  if (!res.ok) {
    throw new CliError(await readError(res, `Upload failed (${res.status}).`));
  }
  return res.json();
}

/**
 * A document's whole source file, as bytes.
 *
 * get_document cuts a long source, because its result lands in an agent's
 * context. A command's output lands in a file or a pipe, and a `get` that
 * prints part of a file is a broken `cat`. So the cut source is read again
 * here, through the path a browser uses: the same object, behind the same
 * read, key and expiry checks.
 */
export async function fetchSource(origin, token, { id, version, sourceFile, k }) {
  return fetchFile(origin, token, { id, version, path: sourceFile, k }, (status) =>
    `${id} is longer than one response, and reading the rest failed (${status}). Nothing was printed.`);
}

/**
 * One file of a version, as the bytes stored, for `get --out` (SPEC §19).
 * A video's or a recording's address answers with a link to it, which fetch
 * follows; a picture, a font or a PDF is streamed.
 */
export async function fetchFile(origin, token, { id, version, path, k }, failed = (status) => `${id}: reading ${path} failed (${status}). Nothing was saved.`) {
  const at = [id, version, ...String(path).split("/")].map(encodeURIComponent).join("/");
  const query = k ? `?${new URLSearchParams({ k })}` : "";
  const res = await fetch(`${origin}/content/${at}${query}`, { headers: headers(token) });
  if (!res.ok) throw new CliError(failed(res.status));
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Every file of a version, for `get --all` (SPEC §19): the zip a browser's
 * Download gives. A large one is answered with a signed link to Storage, and
 * fetch leaves the Authorization header behind when it follows a redirect to
 * another origin, so the token never reaches it.
 */
export async function fetchBundle(origin, token, { id, version, k }) {
  const query = k ? `?${new URLSearchParams({ k })}` : "";
  const res = await fetch(`${origin}/download/${encodeURIComponent(id)}/${encodeURIComponent(version)}${query}`, { headers: headers(token) });
  if (!res.ok) {
    // Over 25 MB the server builds the zip on the first ask, and Hosting cuts
    // the caller off at 60 s while it goes on; the next ask finds it (SPEC §2).
    const wait = res.status >= 500 ? " If it is a large one, it may still be being prepared: run this again in a few minutes." : "";
    throw new CliError(`${id}: reading every file of ${version} failed (${res.status}). Nothing was saved.${wait}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

/**
 * The skills a deployment publishes, and their text.
 *
 * Unauthenticated on purpose: these are static files beside `/llms.txt`,
 * describing what the deployment can do, not anything belonging to an account.
 * Asking for a token to read public instructions would mean an agent has to be
 * credentialed before it can learn how to ask for credentials.
 */
export async function listSkills(origin) {
  const res = await fetch(`${origin}/skills/index.json`);
  if (!res.ok) {
    throw new CliError(
      `${origin} publishes no skills (${res.status}). It may be an older deployment.`,
    );
  }
  const body = await res.json().catch(() => null);
  if (!Array.isArray(body?.skills)) {
    // A Hosting catch-all rewrite answers a missing file with the SPA's
    // index.html and a 200, so "it parsed as JSON" is the real test of whether
    // the endpoint exists — not the status code.
    throw new CliError(`${origin} returned something that is not a skill index.`);
  }
  return body;
}

/** Fetch one skill's Markdown, by the path its index gave. */
export async function fetchSkill(origin, skill) {
  const res = await fetch(`${origin}/${skill.path}`);
  if (!res.ok) throw new CliError(`could not read ${skill.name} (${res.status})`);
  return res.text();
}

/** Only a zip under /skills/, named the way the build names one. */
const PLUGIN_PATH = /^skills\/[a-z0-9][a-z0-9-]*\.zip$/;

/**
 * How to add a deployment's skills to Claude as one plugin, as lines to print.
 * None for a deployment that names no plugin, or names something else: the path
 * is printed, so what a server says is checked first.
 *
 * Only bikeshed.now gets the marketplace, because the skills in it name that
 * address, and this CLI sends its stored token to whichever address is set.
 */
export function pluginSteps(origin, plugin) {
  if (typeof plugin !== "string" || !PLUGIN_PATH.test(plugin)) return [];
  const steps = [
    "Or add them to Claude as one plugin, on a paid plan. Use one route, not both.",
    "The plugin holds instructions only, so connect Bikeshed too.",
    `  claude.ai or Claude Desktop: download ${origin}/${plugin}`,
    "    then Customize > Plugins > Add > Upload plugin",
  ];
  if (origin !== HOSTED_ORIGIN) return steps;
  return [
    ...steps,
    "    or Customize > Plugins > Add > Add marketplace, enter DeputyHumans/bikeshed-now,",
    "    choose Sync, then Add beside Bikeshed",
    "  Claude Code: claude plugin marketplace add DeputyHumans/bikeshed-now",
    "    then claude plugin install bikeshed@bikeshed",
  ];
}

/**
 * Text a server chose, made safe to print in a terminal: control characters
 * (an escape sequence can rewrite what a terminal shows) go, and it is cut to
 * a line's worth.
 */
export function printable(text, max = 200) {
  const clean = String(text ?? "").replace(/[\p{Cc}\p{Cf}]/gu, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

/** The only thing the token endpoint may hand the CLI: a personal access token. */
const ACCESS_TOKEN_RE = /^bsk_[0-9a-f]{32}\.[A-Za-z0-9_-]{20,64}$/;

/**
 * Trade a browser sign-in's code for a token (SPEC §23).
 *
 * Form-encoded, as OAuth defines the token request. Redirects are refused: a
 * token endpoint that moves is not one to send a code and its verifier after.
 * Whatever comes back has to be shaped like a personal access token before it
 * is stored, because it is about to be saved as one and sent on every call.
 */
export async function exchangeCode(tokenEndpoint, { code, verifier, redirectUri, clientId, resource }) {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    code_verifier: verifier,
    resource,
  });
  let res;
  try {
    res = await fetch(tokenEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body,
      redirect: "error",
    });
  } catch (e) {
    throw new CliError(`could not finish signing in: ${e.cause?.code ?? e.message}. Nothing was saved.`);
  }
  const answer = await res.json().catch(() => null);

  if (!res.ok) {
    const error = typeof answer?.error === "string" ? answer.error : `HTTP ${res.status}`;
    const detail = answer?.error_description ? `: ${printable(answer.error_description)}` : "";
    const advice =
      error === "invalid_grant"
        ? "The sign-in code expired or was already used."
        : "The deployment refused the sign-in.";
    throw new CliError(`${advice} Nothing was saved; run \`bikeshed login\` again. (${printable(error, 60)}${detail})`);
  }
  const token = answer?.access_token;
  if (typeof token !== "string" || !ACCESS_TOKEN_RE.test(token)) {
    throw new CliError("The deployment answered with something that is not a Bikeshed token. Nothing was saved.");
  }
  return token;
}

/**
 * Revoke the token being presented, and only it (SPEC §23).
 *
 * A 401 from /tokens means one of two things that need different advice: the
 * token had already stopped working, or the deployment is older than a token
 * revoking itself and still takes only a browser session there. One call with
 * the same token to /mcp tells them apart. Returns "revoked", "invalid" or
 * "unsupported"; a deployment that cannot be reached throws.
 */
export async function revokeOwnToken(origin, token) {
  const res = await fetch(`${origin}/tokens`, {
    method: "POST",
    headers: headers(token, { "Content-Type": "application/json" }),
    body: JSON.stringify({ op: "revoke" }),
  });
  if (res.ok) return "revoked";
  if (res.status !== 401) {
    throw new CliError(await readError(res, `the server returned ${res.status}`));
  }
  const probe = await fetch(`${origin}/mcp`, {
    method: "POST",
    headers: headers(token, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "list_documents", arguments: { limit: 1 } },
    }),
  });
  if (probe.status === 401) return "invalid";
  if (probe.ok) return "unsupported";
  throw new CliError(`the server returned ${probe.status}`);
}

/** What a deployment answers for a tool it does not have. */
const NO_SUCH_TOOL = -32601;

/**
 * Ask for the account, and say apart the three ways of not getting it: a
 * refusal, an address that is not a Bikeshed, and one nobody answers at, where
 * the sign-in may be perfectly good.
 */
async function account(origin, token, args) {
  try {
    return await callTool(origin, token, "get_account", args);
  } catch (e) {
    if (e instanceof CliError) throw e;
    if (e instanceof SyntaxError) throw new CliError(`${origin} answered, but not as a Bikeshed does. Check the address.`);
    const why = printable(e.cause?.code ?? e.message, 80);
    throw new CliError(`could not reach ${origin} (${why}). Your sign-in may be fine: try again, or check the address.`);
  }
}

/**
 * Check that a token works, and say whose it is. A deployment from before
 * `get_account` can only be asked whether the token works: `email` and
 * `credential` are null there.
 */
export async function whoami(origin, token) {
  try {
    const { email, credential } = await account(origin, token, {});
    return { email: email ?? null, credential: credential ?? null };
  } catch (e) {
    if (e.code !== NO_SUCH_TOOL) throw e;
    await callTool(origin, token, "list_documents", { limit: 1 });
    return { email: null, credential: null };
  }
}

/** What the account holds, counted and measured when asked (SPEC §19 "What an account holds"). */
export async function accountUsage(origin, token) {
  try {
    const { email, usage } = await account(origin, token, { usage: true });
    return { email, ...usage };
  } catch (e) {
    if (e.code === NO_SUCH_TOOL) throw new CliError(`${origin} is too old to count what you have there.`);
    throw e;
  }
}

/**
 * Ask for a session to send one large picture, film or recording straight to
 * Storage (SPEC §24). With `docId` and `sha256`, the answer may be
 * `{have: true}`: the document already stores those bytes, and nothing needs
 * sending.
 */
export async function openMediaSession(origin, token, { docId, k, path, size, sha256 }) {
  const res = await fetch(`${origin}/media`, {
    method: "POST",
    headers: headers(token, { "Content-Type": "application/json" }),
    body: JSON.stringify({ ...(docId ? { docId } : {}), ...(k ? { k } : {}), path, size, ...(sha256 ? { sha256 } : {}) }),
  });
  if (res.status === 401) throw new CliError("That token was not accepted. Run `bikeshed login` again.");
  if (!res.ok) throw new CliError(await readError(res, `${path} could not be sent (${res.status}).`));
  return res.json();
}

/** The next byte Storage wants, from a 308's `Range: bytes=0-N`. None means nothing was kept. */
function nextFrom(range) {
  const m = /bytes=0-(\d+)/.exec(range ?? "");
  return m ? Number(m[1]) + 1 : 0;
}

/** Ask a session how much of the file it holds: `Content-Range: bytes *\/total`. */
async function heldBy(url, size) {
  const res = await fetch(url, { method: "PUT", redirect: "manual", headers: { "Content-Range": `bytes */${size}` } });
  if (res.status === 200 || res.status === 201) return size;
  if (res.status === 308) return nextFrom(res.headers.get("range"));
  throw new CliError(`the upload session answered ${res.status}; send the file again`);
}

/**
 * Send a file to a resumable session in chunks, picking up where Storage says
 * it is after a short write, a dropped connection or a server error, so a
 * broken upload of a 200 MB film resumes rather than starts again.
 */
export async function sendToSession(url, path, size, { chunkBytes = 8 * 1024 * 1024, onProgress = () => {}, attempts = 6 } = {}) {
  const fd = openSync(path, "r");
  try {
    let offset = 0;
    let failures = 0;
    while (offset < size) {
      const length = Math.min(chunkBytes, size - offset);
      const chunk = Buffer.alloc(length);
      readSync(fd, chunk, 0, length, offset);
      let res;
      try {
        res = await fetch(url, {
          method: "PUT",
          redirect: "manual",
          headers: { "Content-Range": `bytes ${offset}-${offset + length - 1}/${size}` },
          body: chunk,
        });
      } catch {
        res = null;
      }
      if (res && (res.status === 200 || res.status === 201)) {
        // Storage says it has the whole object. Believe the size it reports,
        // not the status, so an upload closed early is never called sent.
        const object = await res.json().catch(() => null);
        const stored = Number(object?.size);
        if (Number.isFinite(stored) && stored !== size) {
          throw new CliError(`Storage closed the upload of ${path} after ${stored} of ${size} bytes; run the command again`);
        }
        offset = size;
      } else if (res && res.status === 308) {
        // Storage may keep fewer bytes than were sent; it says how many. A
        // session that keeps nothing is failing, and is not tried for ever.
        const next = nextFrom(res.headers.get("range"));
        if (next <= offset) {
          if (++failures > attempts) throw new CliError(`the upload of ${path} stopped moving; run the command again`);
          await delay(Math.min(8000, 250 * 2 ** failures));
        } else {
          failures = 0;
        }
        offset = next;
      } else if (!res || res.status >= 500 || res.status === 429) {
        if (++failures > attempts) throw new CliError(`the upload of ${path} kept failing; run the command again`);
        await delay(Math.min(8000, 250 * 2 ** failures));
        offset = await heldBy(url, size);
      } else {
        throw new CliError(`the upload of ${path} was refused (${res.status})`);
      }
      onProgress(offset);
    }
  } finally {
    closeSync(fd);
  }
}
