// SPDX-License-Identifier: Apache-2.0
// The CLI's credential resolution, wire shape, and error surface (SPEC §19).

/**
 * What is worth testing in a 444-line client, and what is not.
 *
 * Not: whether `fetch` works. Yes: the three things that would be wrong in a
 * way nobody notices until it matters —
 *
 *   1. WHICH credential wins. A flag that loses to a stale config file means
 *      `--token` silently does nothing, and the failure looks like a server
 *      problem rather than a precedence bug.
 *   2. WHAT goes on the wire. The provenance headers are how a reviewer tells
 *      agent activity from a person's; a dropped header is invisible locally
 *      and permanent in the record.
 *   3. HOW a failure is reported. MCP puts tool failures INSIDE a successful
 *      response, so a client that only checks the HTTP status reports success
 *      on every failed tool call.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync, rmSync } from "node:fs";
import { crc32, deflateRawSync } from "node:zlib";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");

/** Run a body with a throwaway XDG_CONFIG_HOME, so no test touches a real one. */
async function withConfig(config, body) {
  const home = mkdtempSync(join(tmpdir(), "bikeshed-cli-"));
  const prev = { ...process.env };
  try {
    process.env.XDG_CONFIG_HOME = home;
    delete process.env.BIKESHED_ORIGIN;
    delete process.env.BIKESHED_TOKEN;
    if (config) {
      mkdirSync(join(home, "bikeshed"), { recursive: true });
      writeFileSync(join(home, "bikeshed", "config.json"), JSON.stringify(config));
    }
    // Imported fresh each time: CONFIG_PATH is resolved at module load.
    const mod = await import(`${SRC}/config.mjs?t=${home}`);
    await body(mod);
  } finally {
    process.env = prev;
    rmSync(home, { recursive: true, force: true });
  }
}

// --- Credential resolution -------------------------------------------------

test("a flag beats the environment, which beats the config file", async () => {
  await withConfig({ origin: "https://from-file.example", token: "file" }, async (m) => {
    assert.equal(m.resolveAuth().token, "file");
    assert.equal(m.resolveAuth().origin, "https://from-file.example");

    process.env.BIKESHED_TOKEN = "env";
    process.env.BIKESHED_ORIGIN = "https://from-env.example";
    assert.equal(m.resolveAuth().token, "env");
    assert.equal(m.resolveAuth().origin, "https://from-env.example");

    const flags = { token: "flag", origin: "https://from-flag.example" };
    assert.equal(m.resolveAuth(flags).token, "flag");
    assert.equal(m.resolveAuth(flags).origin, "https://from-flag.example");
  });
});

test("a trailing slash on the origin is stripped, from every source", async () => {
  await withConfig({ origin: "https://a.example///" }, async (m) => {
    assert.equal(m.resolveAuth().origin, "https://a.example");
    process.env.BIKESHED_ORIGIN = "https://b.example/";
    assert.equal(m.resolveAuth().origin, "https://b.example");
    assert.equal(m.resolveAuth({ origin: "https://c.example//" }).origin, "https://c.example");
  });
});

test("a corrupt config file reads as empty rather than throwing", async () => {
  // A half-written config is not a reason for every command to crash: the
  // recovery is `bikeshed login`, and that has to still be runnable.
  const home = mkdtempSync(join(tmpdir(), "bikeshed-cli-"));
  const prev = { ...process.env };
  try {
    process.env.XDG_CONFIG_HOME = home;
    delete process.env.BIKESHED_TOKEN;
    delete process.env.BIKESHED_ORIGIN;
    mkdirSync(join(home, "bikeshed"), { recursive: true });
    writeFileSync(join(home, "bikeshed", "config.json"), "{ not json");
    const m = await import(`${SRC}/config.mjs?corrupt=${home}`);
    assert.deepEqual(m.readConfig(), {});
    assert.equal(m.resolveAuth().token, "");
  } finally {
    process.env = prev;
    rmSync(home, { recursive: true, force: true });
  }
});

// --- What goes on the wire -------------------------------------------------

/** Swap in a fetch that records the call and returns `body`. */
function stubFetch(body, status = 200) {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    };
  };
  return { calls, restore: () => { globalThis.fetch = real; } };
}

test("a tool call is a JSON-RPC envelope carrying the bearer token and client id", async () => {
  const { callTool, CLIENT_NAME } = await import(`${SRC}/client.mjs`);
  const stub = stubFetch({ jsonrpc: "2.0", id: 1, result: { structuredContent: { ok: true } } });
  try {
    const out = await callTool("https://x.example", "bsk_abc.def", "list_documents", { limit: 1 });
    assert.deepEqual(out, { ok: true });

    assert.equal(stub.calls.length, 1);
    const [call] = stub.calls;
    assert.equal(call.url, "https://x.example/mcp");
    assert.equal(call.init.headers.Authorization, "Bearer bsk_abc.def");
    assert.equal(call.init.headers["X-Bikeshed-Client"], CLIENT_NAME);

    const sent = JSON.parse(call.init.body);
    assert.equal(sent.jsonrpc, "2.0");
    assert.equal(sent.method, "tools/call");
    assert.deepEqual(sent.params, { name: "list_documents", arguments: { limit: 1 } });
  } finally {
    stub.restore();
  }
});

test("the agent header is sent only when BIKESHED_AGENT is set", async () => {
  const { callTool } = await import(`${SRC}/client.mjs`);
  const prev = process.env.BIKESHED_AGENT;
  const body = { result: { structuredContent: {} } };

  let stub = stubFetch(body);
  try {
    delete process.env.BIKESHED_AGENT;
    await callTool("https://x.example", "t", "list_documents");
    assert.equal("X-Bikeshed-Agent" in stub.calls[0].init.headers, false);
  } finally {
    stub.restore();
  }

  stub = stubFetch(body);
  try {
    process.env.BIKESHED_AGENT = "some-agent/1.0";
    await callTool("https://x.example", "t", "list_documents");
    assert.equal(stub.calls[0].init.headers["X-Bikeshed-Agent"], "some-agent/1.0");
  } finally {
    stub.restore();
    if (prev === undefined) delete process.env.BIKESHED_AGENT;
    else process.env.BIKESHED_AGENT = prev;
  }
});

// --- How a failure is reported ---------------------------------------------

test("a tool failure inside a 200 response is still an error", async () => {
  // This is the one a naive client gets wrong: MCP reserves transport errors
  // for transport problems, so a failed tool call arrives as isError on a
  // perfectly successful HTTP response.
  const { callTool, CliError } = await import(`${SRC}/client.mjs`);
  const stub = stubFetch({
    result: { isError: true, content: [{ type: "text", text: "no such document" }] },
  });
  try {
    await assert.rejects(
      () => callTool("https://x.example", "t", "get_document", { id: "nope" }),
      (err) => err instanceof CliError && /no such document/.test(err.message),
    );
  } finally {
    stub.restore();
  }
});

test("a 401 says how to fix it, not what the status code was", async () => {
  const { callTool, CliError } = await import(`${SRC}/client.mjs`);
  const stub = stubFetch({}, 401);
  try {
    await assert.rejects(
      () => callTool("https://x.example", "stale", "list_documents"),
      (err) => err instanceof CliError && /bikeshed login/.test(err.message),
    );
  } finally {
    stub.restore();
  }
});

test("a JSON-RPC protocol error surfaces its message", async () => {
  const { callTool, CliError } = await import(`${SRC}/client.mjs`);
  const stub = stubFetch({ jsonrpc: "2.0", id: 1, error: { code: -32601, message: "Method not found" } });
  try {
    await assert.rejects(
      () => callTool("https://x.example", "t", "nope"),
      (err) => err instanceof CliError && /Method not found/.test(err.message),
    );
  } finally {
    stub.restore();
  }
});

// --- The binary itself -----------------------------------------------------

const run = (args, env = {}) =>
  execFileSync(process.execPath, [join(SRC, "index.mjs"), ...args], {
    encoding: "utf8",
    env: { ...process.env, ...env },
  });

test("help is printed with no arguments and with --help, and exits 0", () => {
  for (const args of [[], ["--help"]]) {
    const out = run(args);
    assert.match(out, /^bikeshed/);
    const commands = ["login", "logout", "publish", "update", "list", "comments", "open"];
    for (const command of [...commands, "fork", "lineage", "comment", "suggest", "folders", "mkdir", "mv", "skills"]) {
      assert.match(out, new RegExp(`\\b${command}\\b`), `${command} is missing from --help`);
    }
    // Whoever installs this package has none of the repository's maintenance
    // scripts, so a note about them is only a puzzle in somebody's terminal.
    assert.doesNotMatch(out, /\bscripts\/|\boperator\b|admin credentials/i);
  }
});

test("--help advertises exactly the commands the CLI runs", () => {
  // skills.test.js takes --help as the list of commands and holds every guide
  // to it, so a command added to the table but not to the usage would be
  // missing from every document with nothing failing. The reverse is a usage
  // line for a command that answers "unknown command".
  const source = readFileSync(join(SRC, "index.mjs"), "utf8");
  const table = source.match(/^const COMMANDS = \{\n([\s\S]*?)^\};/m);
  assert.ok(table, "the COMMANDS table was not found");
  const runs = [...table[1].matchAll(/^ {2}"?([a-z][a-z-]*)\b/gm)].map((m) => m[1]).sort();
  const advertised = [...new Set([...run(["--help"]).matchAll(/^ {2}bikeshed ([a-z][a-z-]*)/gm)].map((m) => m[1]))].sort();
  assert.ok(runs.length > 10, "the COMMANDS table did not parse");
  assert.deepEqual(advertised, runs);
});

test("--help states the size limits the CLI itself enforces, what list lists, and where Markdown's full list is", async () => {
  // It said "Up to 25 MB" long after a picture, film or recording could be 200 MB and a version 500 MB, because nothing tied it to the limits.
  const { MAX_BUNDLE_BYTES, MAX_MEDIA_FILE_BYTES, MAX_VERSION_BYTES } = await import(`${SRC}/folder.mjs`);
  const mb = (n) => `${n / (1024 * 1024)} MB`;
  const help = run(["--help"]).replace(/\s+/g, " ");
  const limits = `A picture, film or recording may be ${mb(MAX_MEDIA_FILE_BYTES)}, everything else ${mb(MAX_BUNDLE_BYTES)} in all, and a version ${mb(MAX_VERSION_BYTES)}.`;
  assert.ok(help.includes(limits), `--help does not say: ${limits}`);
  assert.match(help, /bikeshed list your documents and those shared with you /);
  assert.match(help, /\/skills\/bs-publish\/references\/markdown\.md has the full list/);
});

test("--version and -v say which version is installed, and so does the client header", async () => {
  // Read from the package, never written down twice: a release that bumps
  // package.json and forgets a constant would announce the old number.
  const { version } = JSON.parse(readFileSync(join(SRC, "..", "package.json"), "utf8"));
  assert.match(version, /^\d+\.\d+\.\d+/);
  assert.equal(run(["--version"]), `bikeshed ${version}\n`);
  assert.equal(run(["-v"]), `bikeshed ${version}\n`);
  assert.deepEqual(JSON.parse(run(["--version", "--json"])), { version });
  assert.ok(run(["--help"]).startsWith(`bikeshed ${version} — `), "--help does not say which version");
  const { CLIENT_NAME } = await import(`${SRC}/client.mjs`);
  assert.equal(CLIENT_NAME, `bikeshed-cli/${version}`);
});

test("an unknown command exits non-zero and shows the usage", () => {
  assert.throws(
    () => run(["frobnicate"]),
    (err) => {
      assert.equal(err.status, 1);
      assert.match(err.stderr, /unknown command: frobnicate/);
      assert.match(err.stderr, /publish and revise documents/);
      return true;
    },
  );
});

// --- Organising ------------------------------------------------------------

test("mv will not guess a destination", async () => {
  // The MCP tool treats an omitted `folder` as the workspace root, because
  // JSON-RPC has no way to send an empty one. A positional argument does have a
  // way, and `bikeshed mv report` silently pulling a document out of the folder
  // it was filed in — revoking whatever access that folder granted — is not a
  // mistake this interface should make easy to make.
  assert.throws(
    () => run(["mv", "some-doc"], { BIKESHED_TOKEN: "bsk_a.b" }),
    (err) => {
      assert.equal(err.status, 1);
      assert.match(err.stderr, /usage: bikeshed mv <id> <folder\|root>/);
      return true;
    },
  );
});

/**
 * Run the real binary against a throwaway local server.
 *
 * Stubbing `fetch` tests the client; it cannot test what a COMMAND builds,
 * because the command runs in another process. That distinction matters here:
 * every one of these assertions is about the arguments a command assembles, not
 * about whether the client can send them.
 *
 * The child is spawned ASYNCHRONOUSLY, and that is not a style choice. The
 * server lives on this process's event loop, so `execFileSync` would block the
 * very loop that has to answer the request the child is waiting on — the test
 * deadlocks rather than fails, which is the worst way for a test to be wrong.
 */
const runAsync = (args, env = {}) =>
  promisify(execFile)(process.execPath, [join(SRC, "index.mjs"), ...args], {
    encoding: "utf8",
    env: { ...process.env, ...env },
  });

const tryJson = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
};

async function withServer(respond, body) {
  const seen = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      // `publish` uploads raw bytes, not JSON-RPC, so the body is only parsed
      // when it is JSON. A thrown SyntaxError here would surface as the CLI
      // hanging on a request the server never answered.
      seen.push({ url: req.url, authorization: req.headers.authorization, body: raw ? tryJson(raw) : null });
      respond(req, res);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await body(origin, seen);
  } finally {
    server.close();
  }
}

const rpcOk = (result) => (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: result } }));
};

test("the package stays publishable, and stays cheap to run once", () => {
  // `npx bikeshed-now` is in the agent instructions a deployment serves, so the
  // two properties that make that instruction work are asserted here: the
  // package is not private, and installing it downloads nothing else. A single
  // dependency turns a one-second bootstrap into a tree resolution.
  const manifest = JSON.parse(readFileSync(join(SRC, "..", "package.json"), "utf8"));

  assert.equal(manifest.private, undefined, "a private package cannot be published");
  assert.equal(manifest.name, "bikeshed-now");
  // Spelled without "./", which is what npm's own normaliser writes to the
  // registry: the published manifest and the committed one should agree, and
  // the leading "./" made `npm publish` warn that it had corrected the field.
  assert.equal(manifest.bin.bikeshed, "src/index.mjs");
  assert.deepEqual(manifest.dependencies, undefined, "the client has no runtime dependencies");
  assert.ok(Array.isArray(manifest.files), "publish by allowlist, never by omission");
  for (const required of ["src", "README.md", "LICENSE", "NOTICE"]) {
    assert.ok(manifest.files.includes(required), `${required} is missing from files`);
  }
  // The npm page is the first thing somebody installing it reads.
  assert.ok(existsSync(join(SRC, "..", "README.md")), "cli/README.md is missing");
});

test("`root` is sent as an ABSENT folder, not as a folder named root", async () => {
  await withServer(rpcOk({ id: "some-doc", folder: null }), async (origin, seen) => {
    await runAsync(["mv", "some-doc", "root", "--json"], {
      BIKESHED_ORIGIN: origin,
      BIKESHED_TOKEN: "bsk_a.b",
    });
    const args = seen[0].body.params.arguments;
    // An empty `folder` would be rejected server-side as a missing required
    // argument, and the literal "root" would be looked up as an id and 404.
    // Absence is the only encoding of "the workspace root" that works.
    assert.deepEqual(args, { id: "some-doc" });
    assert.equal("folder" in args, false);
  });
});

test("mv takes the link it was sent, and moves by id alone", async () => {
  await withServer(rpcOk({ id: "notes", folder: "fold123" }), async (origin, seen) => {
    const { stdout } = await runAsync(["mv", "https://bikeshed.example/d/notes?k=tok_0123456789abcdefghijk", "fold123"], {
      BIKESHED_ORIGIN: origin,
      BIKESHED_TOKEN: "bsk_a.b",
    });
    // The whole link sent as an id would 404; the key grants reading, not moving.
    assert.deepEqual(seen[0].body.params.arguments, { id: "notes", folder: "fold123" });
    assert.match(stdout, /moved notes into fold123/);
  });
});

test("a destination folder is sent as the folder argument", async () => {
  await withServer(rpcOk({ id: "some-doc", folder: "fold123" }), async (origin, seen) => {
    await runAsync(["mv", "some-doc", "fold123", "--json"], {
      BIKESHED_ORIGIN: origin,
      BIKESHED_TOKEN: "bsk_a.b",
    });
    assert.equal(seen[0].body.params.name, "move_document");
    assert.deepEqual(seen[0].body.params.arguments, { id: "some-doc", folder: "fold123" });
  });
});

test("fork sends the document, and only the options it was given", async () => {
  await withServer(rpcOk({ docId: "notes-x7k2p9", versionId: "v1", title: "Notes" }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    await runAsync(["fork", "notes", "--json"], env);
    await runAsync(
      ["fork", "https://bikeshed.example/d/notes?k=tok_0123456789abcdefghijk", "--version", "v2", "--folder", "f1", "--title", "Mine", "--json"],
      env,
    );
    assert.equal(seen[0].body.params.name, "fork_document");
    // Absent, not empty: an empty folder would be refused as a missing
    // argument, and an empty title would be an empty title.
    assert.deepEqual(seen[0].body.params.arguments, { id: "notes" });
    assert.deepEqual(seen[1].body.params.arguments, {
      id: "notes",
      k: "tok_0123456789abcdefghijk",
      version: "v2",
      folder: "f1",
      title: "Mine",
    });
  });
});

test("comment sends the passage, what to say about it, and the link's key", async () => {
  const answer = { threadId: "a7Kd", version: "v1", quote: "a single weekend" };
  await withServer(rpcOk(answer), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(
      ["comment", "https://bikeshed.example/d/notes?k=tok_0123456789abcdefghijk", "a", "single", "weekend", "--body", "Which one?", "--prefix", "cut over in "],
      env,
    );
    assert.equal(seen[0].body.params.name, "add_comment");
    assert.deepEqual(seen[0].body.params.arguments, {
      id: "notes",
      k: "tok_0123456789abcdefghijk",
      exact: "a single weekend",
      body: "Which one?",
      prefix: "cut over in ",
    });
    assert.equal(stdout, "opened a7Kd\n");
  });
});

test("comment without something to say is a usage error, and sends nothing", async () => {
  await withServer(rpcOk({}), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    // An unset shell variable sends an empty --body; a thread that says nothing
    // is one somebody has to resolve for no reason.
    for (const args of [["comment", "notes", "a passage"], ["comment", "notes", "a passage", "--body", "  "], ["comment", "notes", "--body", "x"]]) {
      await assert.rejects(runAsync(args, env), (err) => {
        assert.equal(err.code, 1);
        assert.match(err.stderr, /usage: bikeshed comment <id> <text> --body <comment>/);
        return true;
      });
    }
    assert.equal(seen.length, 0);
  });
});

test("lineage asks for the document a link names, with its key", async () => {
  const answer = { id: "notes", forked: false, forkedFrom: [], moreYouCannotOpen: false };
  await withServer(rpcOk(answer), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["lineage", "https://bikeshed.example/d/notes?k=tok_0123456789abcdefghijk"], env);
    assert.equal(seen[0].body.params.name, "get_lineage");
    assert.deepEqual(seen[0].body.params.arguments, { id: "notes", k: "tok_0123456789abcdefghijk" });
    assert.equal(stdout, "notes is not a fork.\n");
  });
});

test("lineage prints the path nearest first, says where it stops, and counts the forks", async () => {
  const answer = {
    id: "gamma",
    forked: true,
    forkedFrom: [
      { id: "beta", title: "Beta", version: "v1", changedSince: true },
      { id: "alpha", title: "Alpha", version: "v2" },
    ],
    moreYouCannotOpen: true,
    forks: {
      total: 3,
      youCannotOpen: 2,
      listed: [{ id: "delta", title: "Delta", visibility: "public", forkedAt: "2026-10-05T09:00:00.000Z", owner: "d@example.com" }],
    },
  };
  await withServer(rpcOk(answer), async (origin) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["lineage", "gamma"], env);
    assert.equal(
      stdout,
      [
        "forked from  beta v1  Beta   (changed since)",
        "  which was  alpha v2  Alpha",
        "  which was   forked from a document you can't open",
        "",
        "forked 3 times; 2 you can't open",
        `  ${"delta".padEnd(34)} public   2026-10-05 Delta  d@example.com`,
        "",
      ].join("\n"),
    );
    // --json is the tool's answer, untouched.
    const json = await runAsync(["lineage", "gamma", "--json"], env);
    assert.deepEqual(JSON.parse(json.stdout), answer);
  });
});

test("a pasted link is read for its id and its unlisted key", async () => {
  // The link is the only place a person ever holds an unlisted document's key,
  // and without it the document answers as an id that does not exist.
  const link = "https://bikeshed.example/d/build-estimate/v2?k=tok_0123456789abcdefghijk";
  await withServer(rpcOk({ source: "", threads: [] }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    await runAsync(["get", link, "--json"], env);
    await runAsync(["comments", link, "--json"], env);
    await runAsync(["reply", link, "t1", "Agreed.", "--json"], env);
    assert.deepEqual(seen[0].body.params.arguments, {
      id: "build-estimate",
      version: "v2",
      k: "tok_0123456789abcdefghijk",
    });
    assert.deepEqual(seen[1].body.params.arguments, {
      id: "build-estimate",
      version: "v2",
      k: "tok_0123456789abcdefghijk",
      includeResolved: false,
    });
    assert.deepEqual(seen[2].body.params.arguments, {
      id: "build-estimate",
      version: "v2",
      k: "tok_0123456789abcdefghijk",
      threadId: "t1",
      body: "Agreed.",
    });
  });
});

test("a bare id, or a link without a key, sends no key", async () => {
  await withServer(rpcOk({ source: "" }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    await runAsync(["get", "build-estimate", "--json"], env);
    await runAsync(["get", "https://bikeshed.example/d/build-estimate", "--json"], env);
    assert.deepEqual(seen[0].body.params.arguments, { id: "build-estimate" });
    assert.deepEqual(seen[1].body.params.arguments, { id: "build-estimate" });
  });
});

// --- A source longer than one tool result ----------------------------------

/**
 * get_document cuts a long source at a CHARACTER count, and stdout counts
 * bytes, so this source is full of characters UTF-8 spends two and three bytes
 * on. The cut copy then differs from the whole one in length, and a client that
 * printed the cut — or decoded and re-encoded the rest — fails on size, not just
 * on content. The cut falls inside <head>, which is how it was found: a
 * document with no <body>.
 */
const WHOLE = `<!doctype html><html><head><style>${"/* — é 漢 */".repeat(30_000)}</style></head><body><h1>Deck</h1></body></html>`;
const CUT = WHOLE.slice(0, 200_000);

/** Run `get` against a deployment whose get_document cut the source. */
async function getAgainst(args, { content = (req, res) => res.end(WHOLE), result = {} } = {}) {
  const requests = [];
  let stdout;
  let failure;
  await withServer(
    (req, res) => {
      requests.push({ url: req.url, authorization: req.headers.authorization });
      if (req.url.startsWith("/content/")) return content(req, res);
      rpcOk({
        id: "big-deck",
        version: "v3",
        sourceFile: "index.html",
        truncated: true,
        source: CUT,
        ...result,
      })(req, res);
    },
    async (origin) => {
      try {
        ({ stdout } = await promisify(execFile)(process.execPath, [join(SRC, "index.mjs"), "get", ...args], {
          encoding: "buffer",
          maxBuffer: 4 * 1024 * 1024,
          env: { ...process.env, BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" },
        }));
      } catch (err) {
        failure = err;
      }
    },
  );
  return { stdout, failure, requests };
}

test("a source get_document cut is printed whole, byte for byte", async () => {
  assert.notEqual(Buffer.byteLength(CUT), Buffer.byteLength(WHOLE), "the fixture must be cut");
  const { stdout, failure, requests } = await getAgainst(["big-deck"]);
  assert.equal(failure, undefined);
  assert.ok(stdout.equals(Buffer.from(WHOLE)), `printed ${stdout.length} bytes, not ${Buffer.byteLength(WHOLE)}`);
  assert.equal(requests[1].url, "/content/big-deck/v3/index.html");
  assert.equal(requests[1].authorization, "Bearer bsk_a.b");
});

test("the rest is read from the source file the tool named, with the link's key", async () => {
  const link = "https://bikeshed.example/d/big-deck?k=tok_0123456789abcdefghijk";
  const { requests } = await getAgainst([link], { result: { sourceFile: "slides/index.html" } });
  assert.equal(requests[1].url, "/content/big-deck/v3/slides/index.html?k=tok_0123456789abcdefghijk");
});

test("--json carries the whole source, and no longer says it was cut", async () => {
  const { stdout } = await getAgainst(["big-deck", "--json"], { result: { cursor: "after-big-deck" } });
  const result = JSON.parse(stdout.toString("utf8"));
  assert.equal(result.truncated, false);
  assert.equal(result.source, WHOLE);
  assert.equal(result.version, "v3", "the rest of the result survives");
  assert.equal(result.cursor, "after-big-deck", "whole-source JSON retains the change cursor");
});

test("when the rest cannot be read, nothing is printed and the command fails", async () => {
  const { failure } = await getAgainst(["big-deck"], {
    content: (req, res) => {
      res.statusCode = 404;
      res.end();
    },
  });
  assert.equal(failure?.code, 1);
  assert.equal(failure.stdout.length, 0, "a partial source must not reach stdout");
  assert.match(failure.stderr.toString("utf8"), /Nothing was printed/);
});

test("a source that was not cut is printed from the one tool call", async () => {
  const { stdout, requests } = await getAgainst(["big-deck"], {
    result: { truncated: false, source: "# Short\n" },
  });
  assert.equal(stdout.toString("utf8"), "# Short\n");
  assert.equal(requests.length, 1);
});

// --- A reading, page by page -------------------------------------------------

/** Run `get` against a deployment that answers get_document with a reading in two pages. */
async function readingAgainst(args) {
  const pages = ['---\nreading: "A Markdown reading"\n---\n\nFirst — é 漢 ', "second page.\n"];
  let stdout;
  let stderr;
  let seen = [];
  await withServer(
    (req, res) => {
      // `withServer` records each request before answering it.
      const asked = seen[seen.length - 1].body.params.arguments;
      const result =
        asked.as === "source"
          ? { id: "plan", version: "v3", as: "source", truncated: false, source: "<p>html</p>" }
          : !asked.offset
            ? { id: "plan", version: "v3", as: "markdown", truncated: true, total: 99, nextOffset: pages[0].length, markdown: pages[0] }
            : { id: "plan", version: "v3", as: "markdown", truncated: false, total: 99, markdown: pages[1] };
      rpcOk(result)(req, res);
    },
    async (origin, requests) => {
      seen = requests;
      ({ stdout, stderr } = await promisify(execFile)(process.execPath, [join(SRC, "index.mjs"), "get", ...args], {
        encoding: "utf8",
        env: { ...process.env, BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" },
      }));
    },
  );
  return { stdout, stderr, calls: seen.map((c) => c.body.params.arguments), pages };
}

test("an HTML document prints as its reading, every page of it, from the first page's version", async () => {
  const { stdout, stderr, calls, pages } = await readingAgainst(["plan"]);
  assert.equal(stdout, pages.join(""));
  assert.deepEqual(calls, [{ id: "plan" }, { id: "plan", version: "v3", offset: pages[0].length }]);
  assert.match(stderr, /A Markdown reading made for agents, not the source\. `bikeshed get plan --source` prints the original\./);
});

test("--json carries the whole reading, and no longer says there is more", async () => {
  const { stdout, pages } = await readingAgainst(["plan", "--json"]);
  const result = JSON.parse(stdout);
  assert.equal(result.markdown, pages.join(""));
  assert.equal(result.truncated, false);
  assert.equal(result.nextOffset, undefined);
});

test("--source asks for the HTML as published", async () => {
  const { stdout, calls, stderr } = await readingAgainst(["plan", "--source"]);
  assert.equal(stdout, "<p>html</p>");
  assert.deepEqual(calls, [{ id: "plan", as: "source" }]);
  assert.equal(stderr, "", "a source is not a reading, and says nothing about being one");
});

test("a link that is not a document is refused rather than sent as an id", () => {
  assert.throws(
    () => run(["get", "https://bikeshed.example/folder/abc"], { BIKESHED_TOKEN: "bsk_a.b" }),
    (err) => {
      assert.equal(err.status, 1);
      assert.match(err.stderr, /not a document link/);
      return true;
    },
  );
});

test("`--json` says where a reader opens the document, not just its id", async () => {
  // The human line has always printed the address; `--json` printed a docId and
  // left whoever read it to know that a URL is the origin, then /d/, then the id.
  const published = {
    docId: "storage-migration",
    versionId: "v1",
    title: "Storage migration",
    fileCount: 1,
    bytes: 24,
    format: "markdown",
  };
  const dir = mkdtempSync(join(tmpdir(), "bshd-publish-"));
  const file = join(dir, "proposal.md");
  writeFileSync(file, "# Storage migration\n");
  try {
    await withServer(
      (req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(published));
      },
      async (origin) => {
        const { stdout } = await runAsync(["publish", file, "--json"], {
          BIKESHED_ORIGIN: origin,
          BIKESHED_TOKEN: "bsk_a.b",
        });
        const result = JSON.parse(stdout);
        assert.equal(result.url, `${origin}/d/storage-migration`);
        assert.equal(result.docId, "storage-migration", "the rest of the result survives");
      },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** Publish `file` with `args` against a server that answers with `docId`. */
async function publishAgainst(docId, args) {
  const dir = mkdtempSync(join(tmpdir(), "bshd-publish-id-"));
  const file = join(dir, "platform.md");
  writeFileSync(file, "# 01-platform\n");
  try {
    let seen;
    let output;
    await withServer(
      (req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ docId, versionId: "v1", title: "01-platform", fileCount: 1, bytes: 14, format: "markdown" }));
      },
      async (origin, requests) => {
        output = await runAsync(["publish", file, ...args], {
          BIKESHED_ORIGIN: origin,
          BIKESHED_TOKEN: "bsk_a.b",
        });
        seen = requests;
      },
    );
    return { url: new URL(seen[0].url, "http://x"), ...output };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("publish --id asks the deployment for that id, and says nothing when it gets it", async () => {
  // `--id` has to be a declared option. The parser is not strict, so an
  // undeclared one parses as `true` and its value as a stray positional: the
  // publish goes ahead at an id from the title and nobody is told.
  const { url, stderr } = await publishAgainst("01-platform", ["--id", "01-platform", "--json"]);
  assert.equal(url.pathname, "/publish");
  assert.equal(url.searchParams.get("id"), "01-platform");
  assert.equal(stderr, "");
});

test("publish without --id sends no id", async () => {
  const { url } = await publishAgainst("01-platform", ["--json"]);
  assert.equal(url.searchParams.has("id"), false);
});

test("publish --id says so when the document landed somewhere else", async () => {
  const { stdout, stderr } = await publishAgainst("01-platform-k3x9qz", ["--id", "01-platform", "--json"]);
  assert.match(stderr, /01-platform was not available; published at 01-platform-k3x9qz/);
  assert.equal(JSON.parse(stdout).docId, "01-platform-k3x9qz", "stdout stays parseable");
});

test("publish --id with no value is a usage error, not a publish", () => {
  assert.throws(
    () => run(["publish", "whatever.md", "--id"], { BIKESHED_TOKEN: "bsk_a.b" }),
    (err) => {
      assert.equal(err.status, 1);
      assert.match(err.stderr, /usage: bikeshed publish <file\|folder> --id <id>/);
      return true;
    },
  );
});

test("an address the deployment supplied wins over one the client can build", async () => {
  // A deployment serving on a configured public origin knows its canonical
  // address; the origin this client happens to have reached may be a channel.
  const dir = mkdtempSync(join(tmpdir(), "bshd-update-"));
  const file = join(dir, "proposal.md");
  writeFileSync(file, "# Storage migration\n");
  try {
    await withServer(
      rpcOk({
        versionId: "v2",
        fileCount: 1,
        bytes: 24,
        deduped: false,
        url: "https://example.test/d/storage-migration",
      }),
      async (origin) => {
        const { stdout } = await runAsync(["update", "storage-migration", file, "--json"], {
          BIKESHED_ORIGIN: origin,
          BIKESHED_TOKEN: "bsk_a.b",
        });
        assert.equal(JSON.parse(stdout).url, "https://example.test/d/storage-migration");
      },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/**
 * Update a document from a .zip against a server that records the raw request.
 *
 * Bytes are kept as a Buffer, not decoded: decoding is exactly how the bug this
 * covers corrupted an archive, and `withServer` decodes.
 */
async function updateWithZip(ref, extra = []) {
  const dir = mkdtempSync(join(tmpdir(), "bshd-update-zip-"));
  const file = join(dir, "deck.zip");
  // A local-file header, then bytes that are not valid UTF-8. Read as text,
  // 0xff and 0xfe become U+FFFD and the archive no longer parses.
  const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0xff, 0xfe, 0x00, 0x80, 0x81]);
  writeFileSync(file, bytes);
  const seen = [];
  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      seen.push({ url: new URL(req.url, "http://x"), headers: req.headers, body: Buffer.concat(chunks) });
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ docId: "deck", versionId: "v2", fileCount: 3, bytes: 9, deduped: false }));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const { stdout } = await runAsync(["update", ref, file, "--json", ...extra], {
      BIKESHED_ORIGIN: origin,
      BIKESHED_TOKEN: "bsk_a.b",
    });
    return { seen, bytes, origin, result: JSON.parse(stdout) };
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test("update with a .zip sends its bytes, unread, as a new version of that document", async () => {
  // It used to read the archive as UTF-8 and send the text through
  // update_document, which turned every byte above 0x7f into U+FFFD.
  const { seen, bytes, origin, result } = await updateWithZip("deck");
  assert.equal(seen.length, 1);
  const [request] = seen;
  assert.equal(request.url.pathname, "/publish");
  assert.equal(request.url.searchParams.get("update"), "deck");
  assert.equal(request.url.searchParams.get("filename"), "deck.zip");
  assert.equal(request.url.searchParams.has("id"), false, "an update must not ask for a new address");
  assert.equal(request.headers["content-type"], "application/octet-stream");
  assert.equal(request.headers.authorization, "Bearer bsk_a.b");
  assert.ok(request.body.equals(bytes), "the archive was altered on the way");
  assert.equal(result.versionId, "v2");
  assert.equal(result.url, `${origin}/d/deck`);
});

test("update with an AGENTS.md alone lays it over the current version by its name, never as the page", async () => {
  // An AGENTS.md (or a VOICE.md) is never a page (SPEC §25). Sent as the page,
  // an HTML document's update was refused as a Markdown reading.
  for (const name of ["AGENTS.md", "VOICE.md"]) {
    const dir = mkdtempSync(join(tmpdir(), "bikeshed-agents-"));
    const file = join(dir, name);
    writeFileSync(file, "# Instructions for agents\n\n- Recheck the totals after any edit.\n");
    const seen = [];
    const server = createServer((req, res) => {
      const chunks = [];
      req.on("data", (chunk) => chunks.push(chunk));
      req.on("end", () => {
        seen.push({ url: new URL(req.url, "http://x"), body: Buffer.concat(chunks) });
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ docId: "invoice", versionId: "v2", fileCount: 4, bytes: 9, deduped: false }));
      });
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    try {
      await runAsync(["update", "invoice", file, "--json"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    } finally {
      server.close();
      rmSync(dir, { recursive: true, force: true });
    }
    const upload = seen.find((r) => r.url.pathname === "/publish");
    assert.ok(upload, `${name}: no upload; requests were ${seen.map((r) => r.url.pathname).join(", ")}`);
    assert.equal(upload.url.searchParams.get("merge"), "1", `${name} must be laid over the version by its name`);
    assert.ok(!seen.some((r) => r.url.pathname === "/mcp"), `${name} went to update_document as the page`);
  }
});

test("update with a .zip carries an unlisted link's key", async () => {
  const { seen } = await updateWithZip("https://bikeshed.example/d/deck?k=tok_0123456789abcdefghijk");
  assert.equal(seen[0].url.searchParams.get("update"), "deck");
  assert.equal(seen[0].url.searchParams.get("k"), "tok_0123456789abcdefghijk");
});

test("mkdir sends a parent only when one was given", async () => {
  await withServer(rpcOk({ folderId: "f1", name: "Reviews" }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    await runAsync(["mkdir", "Reviews", "--json"], env);
    assert.deepEqual(seen[0].body.params.arguments, { name: "Reviews" });

    await runAsync(["mkdir", "Reviews", "--parent", "f0", "--json"], env);
    assert.deepEqual(seen[1].body.params.arguments, { name: "Reviews", parent: "f0" });
  });
});

// --- Listing ---------------------------------------------------------------

test("list sends the cursor its own `… more` line tells you to pass", async () => {
  // The hint was printed, the flag was parsed, and the value was dropped before
  // the request — so following the hint returned the first page again, and
  // nothing past the newest page was reachable from the terminal at all.
  await withServer(rpcOk({ documents: [], nextCursor: null }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    await runAsync(["list", "--json"], env);
    assert.deepEqual(seen[0].body.params.arguments, { limit: 20 });

    await runAsync(["list", "--cursor", "older-doc", "--limit", "5", "--json"], env);
    assert.deepEqual(seen[1].body.params.arguments, { limit: 5, cursor: "older-doc" });
  });
});

test("list --all follows nextCursor to the last page and prints one list", async () => {
  const row = (id) => ({ id, title: id, version: "v1", visibility: "private" });
  const pages = [
    { documents: [row("newest"), row("newer")], nextCursor: "newer" },
    { documents: [row("oldest")], nextCursor: null },
  ];
  let served = 0;
  const respond = (req, res) => rpcOk(pages[served++])(req, res);

  await withServer(respond, async (origin, seen) => {
    const { stdout } = await runAsync(["list", "--all", "--json"], {
      BIKESHED_ORIGIN: origin,
      BIKESHED_TOKEN: "bsk_a.b",
    });
    assert.equal(seen.length, 2);
    assert.equal(seen[0].body.params.arguments.cursor, undefined);
    assert.equal(seen[1].body.params.arguments.cursor, "newer");
    // The same shape as one page, so a script reads `--all` with the parser it
    // already has, and a null cursor says there is nothing left to fetch.
    const result = JSON.parse(stdout);
    assert.deepEqual(result.documents.map((d) => d.id), ["newest", "newer", "oldest"]);
    assert.equal(result.nextCursor, null);
  });
});

// --- Skills ----------------------------------------------------------------

const skillsHost = (index, text = "---\nname: x\n---\n") => (req, res) => {
  if (req.url === "/skills/index.json") {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(index));
    return;
  }
  res.setHeader("Content-Type", "text/markdown");
  res.end(text);
};

test("skills install writes one SKILL.md per skill, under the given directory", async () => {
  const index = {
    skills: [
      { name: "bikeshed-publishing", description: "d", path: "skills/bikeshed-publishing/SKILL.md" },
    ],
  };
  const body = "---\nname: bikeshed-publishing\ndescription: d\n---\n\n# Publishing\n";
  await withServer(skillsHost(index, body), async (origin) => {
    const dir = mkdtempSync(join(tmpdir(), "bshd-skills-"));
    await runAsync(["skills", "install", dir], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "" });
    assert.equal(readFileSync(join(dir, "bikeshed-publishing", "SKILL.md"), "utf8"), body);
    rmSync(dir, { recursive: true, force: true });
  });
});

test("a skill name that is a path is refused before anything is written", async () => {
  // The name decides a directory on this machine. A deployment is not an
  // adversary, but a name is the wrong place to find out it could have been
  // one — and this is the only command in the CLI that writes files it was
  // handed by a server.
  const index = { skills: [{ name: "../../../evil", description: "d", path: "skills/x/SKILL.md" }] };
  await withServer(skillsHost(index), async (origin) => {
    const dir = mkdtempSync(join(tmpdir(), "bshd-skills-"));
    await assert.rejects(
      () => runAsync(["skills", "install", dir], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "" }),
      (err) => {
        assert.equal(err.code, 1);
        assert.match(err.stderr, /unusable name/);
        return true;
      },
    );
    assert.equal(existsSync(join(dir, "..", "..", "..", "evil")), false);
    rmSync(dir, { recursive: true, force: true });
  });
});

for (const [kind, name] of [["parent", ".."], ["uppercase", "Bikeshed"], ["underscore", "bikeshed_skill"]]) {
  test(`skills whitelist refuses the ${kind} name before writing its first entry`, async () => {
    const index = { skills: [{ name, description: "d", path: "skills/x/SKILL.md" }] };
    await withServer(skillsHost(index), async (origin) => {
      const parent = mkdtempSync(join(tmpdir(), "bshd-skills-rule-"));
      const dir = join(parent, "installed");
      mkdirSync(dir);
      try {
        await assert.rejects(
          runAsync(["skills", "install", dir, "--json"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "" }),
          (e) => e.code === 1 && /unusable name/.test(e.stderr),
        );
        assert.deepEqual(readdirSync(dir), [], "the first rejected entry writes nothing");
        assert.deepEqual(readdirSync(parent), ["installed"], "no parent-directory file is written");
      } finally { rmSync(parent, { recursive: true, force: true }); }
    });
  });
}

test("a skill index that is really the SPA's index.html is rejected", async () => {
  // Hosting answers an unknown path with the single-page app and a 200, so a
  // deployment too old to publish skills does not 404 — it returns a web page.
  // Checking the status code alone would hand that to the parser.
  const { listSkills, CliError } = await import(`${SRC}/client.mjs`);
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => {
      throw new SyntaxError("Unexpected token <");
    },
  });
  try {
    await assert.rejects(() => listSkills("https://x.example"), CliError);
  } finally {
    globalThis.fetch = real;
  }
});

test("a command that needs a token says so instead of calling out", () => {
  // No token, no network: the check has to happen before the request, or the
  // first thing a new user sees is a 401 from a server they never configured.
  assert.throws(
    () => run(["list"], { BIKESHED_TOKEN: "", XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), "bshd-")) }),
    (err) => {
      assert.equal(err.status, 1);
      assert.match(err.stderr, /bikeshed login/);
      return true;
    },
  );
});

test("skills does not demand a token, because skills are public", () => {
  // They are static files beside /llms.txt. Requiring a credential to read the
  // instructions would mean an agent has to be credentialed before it can learn
  // how to ask for a credential.
  assert.throws(
    () =>
      run(["skills"], {
        BIKESHED_TOKEN: "",
        BIKESHED_ORIGIN: "http://127.0.0.1:1",
        XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), "bshd-")),
      }),
    (err) => {
      assert.equal(err.status, 1);
      // It got as far as the network — the point — rather than stopping at the
      // credential check, which would have said "bikeshed login" instead.
      assert.doesNotMatch(err.stderr, /bikeshed login/);
      return true;
    },
  );
});

/** An index as a deployment serves it, without the fields nothing here reads. */
const servedSkills = (extra = {}) => ({
  skills: [{ name: "bs-publish", description: "d", path: "skills/bs-publish/SKILL.md" }],
  ...extra,
});

const noCredentials = { BIKESHED_TOKEN: "" };

test("help and the skill list name the project directories, never a home directory", async () => {
  // A write under somebody's home stops to ask for a permission the project
  // directory does not need, which is why the agent guide prefers it. This was
  // the one place still sending a reader to ~/.claude/skills.
  const help = run(["--help"]);
  await withServer(skillsHost(servedSkills()), async (origin) => {
    const { stdout } = await runAsync(["skills"], { ...noCredentials, BIKESHED_ORIGIN: origin });
    for (const [where, text] of [["--help", help], ["skills", stdout]]) {
      assert.match(text, /\.claude\/skills/, `${where} does not name Claude Code's directory`);
      assert.match(text, /\.agents\/skills/, `${where} does not name the other agents' directory`);
      assert.doesNotMatch(text, /~\/\.claude/, `${where} sends a reader to their home directory`);
    }
  });
});

test("help says where the Claude plugin comes from", () => {
  // Help is static, so it cannot give an address. `bikeshed skills` does.
  const help = run(["--help"]);
  assert.match(help, /Customize > Plugins > Add > Upload plugin/);
  assert.match(help, /Account/);
});

test("the skill list gives the plugin's address and where to upload it", async () => {
  await withServer(skillsHost(servedSkills({ plugin: "skills/bikeshed-plugin.zip" })), async (origin) => {
    const { stdout } = await runAsync(["skills"], { ...noCredentials, BIKESHED_ORIGIN: origin });
    assert.ok(stdout.includes(`${origin}/skills/bikeshed-plugin.zip`), stdout);
    assert.match(stdout, /Customize > Plugins > Add > Upload plugin/);
    assert.doesNotMatch(stdout, /DeputyHumans/, "another deployment was offered the bikeshed.now marketplace");
  });
});

for (const [kind, extra] of [
  ["no plugin, as an older deployment has", {}],
  ["a plugin that is not a path of ours", { plugin: "javascript:alert(1)" }],
  ["a plugin holding an escape sequence", { plugin: "skills/\u001b[2Jx.zip" }],
]) {
  test(`the skill list offers nothing to upload for ${kind}`, async () => {
    await withServer(skillsHost(servedSkills(extra)), async (origin) => {
      const { stdout } = await runAsync(["skills"], { ...noCredentials, BIKESHED_ORIGIN: origin });
      assert.doesNotMatch(stdout, /Upload plugin/);
      assert.doesNotMatch(stdout, /javascript:|\u001b/);
    });
  });
}

test("only bikeshed.now is offered the marketplace, because its skills name that address", async () => {
  // Someone running their own deployment who adds it gets skills naming the
  // hosted one, and this CLI sends its stored token to whichever address is set.
  const { pluginSteps } = await import(`${SRC}/client.mjs`);
  const zip = "skills/bikeshed-plugin.zip";
  const hosted = pluginSteps("https://bikeshed.now", zip).join("\n");
  assert.ok(hosted.includes("https://bikeshed.now/skills/bikeshed-plugin.zip"), hosted);
  assert.match(hosted, /Customize > Plugins > Add > Add marketplace/);
  assert.match(hosted, /claude plugin marketplace add DeputyHumans\/bikeshed-now/);
  assert.match(hosted, /claude plugin install bikeshed@bikeshed/);
  for (const elsewhere of ["https://docs.example.com", "https://bikeshed.now.example.com", "http://bikeshed.now"]) {
    assert.doesNotMatch(pluginSteps(elsewhere, zip).join("\n"), /marketplace/i, elsewhere);
  }
});

test("skills --json is still exactly what the deployment serves", async () => {
  const index = servedSkills({ plugin: "skills/bikeshed-plugin.zip" });
  await withServer(skillsHost(index), async (origin) => {
    const { stdout } = await runAsync(["skills", "--json"], { ...noCredentials, BIKESHED_ORIGIN: origin });
    assert.deepEqual(JSON.parse(stdout), index);
  });
});

/** A skills directory an earlier install left behind, plus one that is the reader's own. */
function earlierInstall() {
  const dir = mkdtempSync(join(tmpdir(), "bshd-skills-old-"));
  for (const name of ["bikeshed-publishing", "bikeshed-feedback", "my-own-skill"]) {
    mkdirSync(join(dir, name));
    writeFileSync(join(dir, name, "SKILL.md"), `---\nname: ${name}\n---\n`);
  }
  return dir;
}

test("installing over the old names says so, and leaves them where they are", async () => {
  // `install` only adds, so the rename left two copies of each skill and an
  // agent finds both. A directory here may hold somebody's edits, so it says
  // what to delete rather than deleting it.
  await withServer(skillsHost(servedSkills()), async (origin) => {
    const dir = earlierInstall();
    try {
      const { stderr } = await runAsync(["skills", "install", dir], { ...noCredentials, BIKESHED_ORIGIN: origin });
      assert.ok(stderr.includes(join(dir, "bikeshed-publishing")), stderr);
      assert.ok(stderr.includes(join(dir, "bikeshed-feedback")), stderr);
      assert.doesNotMatch(stderr, /my-own-skill/, "a directory that is not ours was called old");
      assert.match(stderr, /[Dd]elete/);
      for (const name of ["bikeshed-publishing", "bikeshed-feedback", "my-own-skill", "bs-publish"]) {
        assert.equal(existsSync(join(dir, name, "SKILL.md")), true, `${name} is gone`);
      }

      const { stdout } = await runAsync(["skills", "install", dir, "--json"], { ...noCredentials, BIKESHED_ORIGIN: origin });
      assert.deepEqual(JSON.parse(stdout).leftovers, ["bikeshed-publishing", "bikeshed-feedback"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

test("a fresh install says nothing more, and its --json is what it always was", async () => {
  await withServer(skillsHost(servedSkills()), async (origin) => {
    const dir = mkdtempSync(join(tmpdir(), "bshd-skills-fresh-"));
    try {
      const { stdout, stderr } = await runAsync(["skills", "install", dir, "--json"], { ...noCredentials, BIKESHED_ORIGIN: origin });
      assert.equal(stderr, "");
      assert.deepEqual(JSON.parse(stdout), { installed: [join("bs-publish", "SKILL.md")], into: dir });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

test("a deployment still serving an old name is not told that name is old", async () => {
  // An older self-hosted deployment serves them as its current skills, and
  // installing from it writes that very directory.
  const index = { skills: [{ name: "bikeshed-publishing", description: "d", path: "skills/bikeshed-publishing/SKILL.md" }] };
  await withServer(skillsHost(index), async (origin) => {
    const dir = mkdtempSync(join(tmpdir(), "bshd-skills-older-"));
    try {
      const { stderr } = await runAsync(["skills", "install", dir], { ...noCredentials, BIKESHED_ORIGIN: origin });
      assert.equal(stderr, "");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

test("skills install takes the deployment from --origin over the last sign-in", async () => {
  // Every install line in the guides names --origin because of this order: with
  // no flag a stale sign-in, or failing that bikeshed.now, decides whose skills
  // a self-hosted deployment's reader gets, and those skills name that address.
  await withServer(skillsHost(servedSkills()), async (origin, seen) => {
    const home = mkdtempSync(join(tmpdir(), "bshd-skills-signin-"));
    const dir = mkdtempSync(join(tmpdir(), "bshd-skills-origin-"));
    mkdirSync(join(home, "bikeshed"));
    writeFileSync(join(home, "bikeshed", "config.json"), JSON.stringify({ origin: "http://127.0.0.1:1" }));
    const env = { BIKESHED_TOKEN: "", BIKESHED_ORIGIN: "", XDG_CONFIG_HOME: home };
    try {
      await assert.rejects(runAsync(["skills", "install", dir], env), "with no flag it follows the last sign-in");
      assert.equal(seen.length, 0);
      await runAsync(["skills", "install", dir, "--origin", origin], env);
      assert.equal(existsSync(join(dir, "bs-publish", "SKILL.md")), true);
    } finally {
      rmSync(home, { recursive: true, force: true });
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

test("suggest sends the passage and its replacement, and only the options it was given", async () => {
  await withServer(rpcOk({ threadId: "t9", version: "v3" }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["suggest", "plan", "a", "single", "weekend", "--with", "two weekends"], env);
    assert.equal(seen[0].body.params.name, "suggest_edit");
    assert.deepEqual(seen[0].body.params.arguments, {
      id: "plan",
      exact: "a single weekend",
      replacement: "two weekends",
    });
    assert.match(stdout, /suggested in t9; a person who can approve will accept or reject it/);

    await runAsync(
      ["suggest", "https://bikeshed.example/d/plan?k=tok_0123456789abcdefghijk", "yes", "--delete",
        "--note", "Redundant.", "--suffix", " and", "--json"],
      env,
    );
    assert.deepEqual(seen[1].body.params.arguments, {
      id: "plan",
      k: "tok_0123456789abcdefghijk",
      exact: "yes",
      replacement: "",
      note: "Redundant.",
      suffix: " and",
    });
  });
});

test("suggest wants exactly one of --with and --delete", () => {
  for (const args of [
    ["suggest", "plan", "text"],
    ["suggest", "plan", "text", "--with", "x", "--delete"],
    ["suggest", "plan", "--with", "x"],
  ]) {
    assert.throws(
      () => run(args, { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" }),
      (e) => e.status !== 0 && /usage: bikeshed suggest/.test(e.stderr),
      args.join(" "),
    );
  }
});

test("comments prints a suggestion's change and whether it is decided", async () => {
  const answer = {
    id: "plan",
    version: "v3",
    threads: [
      { threadId: "t1", quote: "a single weekend", section: "", resolved: false,
        suggestion: { replacement: "two weekends", state: "pending" }, comments: [] },
      { threadId: "t2", quote: "very", section: "", resolved: true,
        suggestion: { replacement: "", state: "accepted" }, comments: [] },
    ],
  };
  await withServer(rpcOk(answer), async (origin) => {
    const { stdout } = await runAsync(["comments", "plan", "--all"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.match(stdout, /“a single weekend”\n   → “two weekends”  \[pending\]/);
    assert.match(stdout, /“very”\n   → \(delete it\)  \[accepted\]/);
  });
});

test("comments prints the link that opens the document on each thread, when the server gives one", async () => {
  const answer = {
    id: "plan",
    version: "v3",
    threads: [
      { threadId: "t1", url: "https://bikeshed.example/d/plan/v3#comment=t1", quote: "a single weekend", section: "", resolved: false, comments: [] },
      { threadId: "t2", quote: "very", section: "", resolved: false, comments: [] },
    ],
  };
  await withServer(rpcOk(answer), async (origin) => {
    const { stdout } = await runAsync(["comments", "plan"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.match(stdout, /── t1\n   https:\/\/bikeshed\.example\/d\/plan\/v3#comment=t1\n   “a single weekend”/);
    assert.match(stdout, /── t2\n   “very”/, "a thread with no link prints none");
  });
});

test("revise and withdraw send the thread, the change, and the link's key", async () => {
  await withServer(rpcOk({ threadId: "s1", version: "v1", state: "pending" }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const link = "https://bikeshed.example/d/plan?k=tok_0123456789abcdefghijk";
    await runAsync(["revise", "plan", "s1", "--with", "a fortnight", "--note", "Longer.", "--json"], env);
    await runAsync(["revise", link, "s1", "--delete", "--json"], env);
    const { stdout } = await runAsync(["withdraw", "plan", "s1"], env);
    assert.equal(seen[0].body.params.name, "revise_suggestion");
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", threadId: "s1", replacement: "a fortnight", note: "Longer." });
    assert.deepEqual(seen[1].body.params.arguments, {
      id: "plan",
      k: "tok_0123456789abcdefghijk",
      threadId: "s1",
      replacement: "",
    });
    assert.equal(seen[2].body.params.name, "withdraw_suggestion");
    assert.deepEqual(seen[2].body.params.arguments, { id: "plan", threadId: "s1" });
    assert.match(stdout, /withdrew s1/);
  });
});

test("revise and withdraw refuse what they cannot mean", () => {
  const env = { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" };
  for (const args of [
    ["revise", "plan", "s1"],
    ["revise", "plan", "s1", "--with", "x", "--delete"],
    ["revise", "plan", "--with", "x"],
    ["revise", "plan", "s1", "stray", "--with", "x"],
    ["withdraw", "plan"],
  ]) {
    assert.throws(
      () => run(args, env),
      (e) => e.status !== 0 && /usage: bikeshed (revise|withdraw)/.test(e.stderr),
      args.join(" "),
    );
  }
  assert.throws(
    () => run(["revise", "plan", "s1", "--with", ""], env),
    (e) => e.status !== 0 && /say --delete if you mean that/.test(e.stderr),
  );
});

test("comments asks for an earlier version only when told to", async () => {
  await withServer(rpcOk({ id: "plan", version: "v2", threads: [] }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    await runAsync(["comments", "plan", "--json"], env);
    await runAsync(["comments", "plan", "--version", "v2", "--all", "--json"], env);
    assert.equal(seen[0].body.params.name, "get_comments");
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", includeResolved: false });
    assert.deepEqual(seen[1].body.params.arguments, { id: "plan", version: "v2", includeResolved: true });
  });
});

test("comments prints what a suggestion said before each change, oldest first", async () => {
  const answer = {
    id: "plan",
    version: "v3",
    threads: [
      { threadId: "t1", quote: "a single weekend", section: "", resolved: true,
        suggestion: {
          replacement: "a month",
          state: "withdrawn",
          revisions: [
            { replacement: "two weekends", at: "2026-10-08T10:00:00.000Z", via: "web" },
            { replacement: "", note: "Dual-write.", at: "2026-10-08T11:00:00.000Z", via: "mcp" },
          ],
        },
        comments: [] },
    ],
  };
  await withServer(rpcOk(answer), async (origin) => {
    const { stdout } = await runAsync(["comments", "plan", "--all"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.match(stdout, /→ “a month”  \[withdrawn\]\n     was “two weekends”\n     was \(delete it\)  \(Dual-write\.\)\n/);
  });
});

test("an empty --with is refused, since a deletion is asked for by name", () => {
  assert.throws(
    () => run(["suggest", "plan", "text", "--with", ""], { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" }),
    (e) => e.status !== 0 && /say --delete if you mean that/.test(e.stderr),
  );
});

test("rename sends the id and the rest of the line as the title, never a link's key", async () => {
  await withServer(rpcOk({ id: "plan", title: "Cut-over plan" }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["rename", "plan", "Cut-over", "plan"], env);
    assert.equal(seen[0].body.params.name, "rename_document");
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", title: "Cut-over plan" });
    assert.match(stdout, /renamed plan to “Cut-over plan”/);

    await runAsync(["rename", "https://bikeshed.example/d/plan?k=tok_0123456789abcdefghijk", "Cut-over plan", "--json"], env);
    assert.deepEqual(seen[1].body.params.arguments, { id: "plan", title: "Cut-over plan" });
  });
});

test("rename wants a title", () => {
  assert.throws(
    () => run(["rename", "plan"], { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" }),
    (e) => e.status !== 0 && /usage: bikeshed rename <id> <title>/.test(e.stderr),
  );
});

test("rename --address moves the document, alone or with a title, and says its old links keep working", async () => {
  const answer = { id: "plan", title: "Q3 plan", address: "q3-plan", url: "https://bikeshed.example/d/q3-plan", aliases: [] };
  await withServer(rpcOk(answer), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["rename", "plan", "--address", "q3-plan"], env);
    assert.equal(seen[0].body.params.name, "rename_document");
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", address: "q3-plan" });
    assert.match(stdout, /plan is at https:\/\/bikeshed\.example\/d\/q3-plan now; links to its old addresses keep working/);
    assert.doesNotMatch(stdout, /renamed/, "nothing was retitled");

    const both = await runAsync(["rename", "plan", "--title", "Q3 plan", "--address", "q3-plan"], env);
    assert.deepEqual(seen[1].body.params.arguments, { id: "plan", title: "Q3 plan", address: "q3-plan" });
    assert.match(both.stdout, /renamed plan to “Q3 plan”/);
    assert.match(both.stdout, /links to its old addresses keep working/);

    // The title as the rest of the line still works beside --address.
    await runAsync(["rename", "plan", "Q3", "plan", "--address", "q3-plan", "--json"], env);
    assert.deepEqual(seen[2].body.params.arguments, { id: "plan", title: "Q3 plan", address: "q3-plan" });
  });
});

test("rename names a document by any address it has, or a link to one, and sends that for the server to resolve", async () => {
  await withServer(rpcOk({ id: "plan", title: "Plan", address: "q3-plan" }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    await runAsync(["rename", "old-plan", "Plan"], env);
    assert.deepEqual(seen[0].body.params.arguments, { id: "old-plan", title: "Plan" });
    await runAsync(["rename", "https://bikeshed.example/d/old-plan/v3?k=tok_0123456789abcdefghijk", "--address", "q4-plan"], env);
    assert.deepEqual(seen[1].body.params.arguments, { id: "old-plan", address: "q4-plan" });
  });
});

test("rename refuses a title given twice, an empty --address, and nothing to change", () => {
  const env = { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" };
  assert.throws(() => run(["rename", "plan", "Plan", "--title", "Plan"], env), (e) => e.status !== 0 && /give the title once/.test(e.stderr));
  assert.throws(() => run(["rename", "plan", "--address", ""], env), (e) => e.status !== 0 && /--address needs the new address/.test(e.stderr));
  assert.throws(() => run(["rename", "plan", "--address"], env), (e) => e.status !== 0 && /--address needs the new address/.test(e.stderr));
  assert.throws(() => run(["rename", "plan", "--title", ""], env), (e) => e.status !== 0 && /usage: bikeshed rename/.test(e.stderr));
});

test("rename --file sends rename_document with fileName alone, and says the file's new name", async () => {
  const answer = { id: "plan", fileName: "q3-plan.md", address: "plan", url: "https://bikeshed.example/d/plan" };
  await withServer(rpcOk(answer), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["rename", "https://bikeshed.example/d/plan?k=tok_0123456789abcdefghijk", "--file", "q3-plan.md"], env);
    assert.equal(seen[0].body.params.name, "rename_document");
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", fileName: "q3-plan.md" });
    assert.equal(stdout, "plan's file is q3-plan.md now; GitHub follows at the next sync\n");
  });
});

test("rename --file --json prints the server's answer", async () => {
  const answer = { id: "plan", fileName: "q3-plan.md", address: "plan", url: "https://bikeshed.example/d/plan" };
  await withServer(rpcOk(answer), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["rename", "plan", "--file", "q3-plan.md", "--json"], env);
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", fileName: "q3-plan.md" });
    assert.deepEqual(JSON.parse(stdout), answer);
  });
});

test("rename --file with a title or --address is refused before any request", async () => {
  const words = /rename the file on its own, without a title or an address/;
  await withServer(rpcOk({ id: "plan", fileName: "q3-plan.md" }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    for (const args of [
      ["rename", "plan", "Q3", "plan", "--file", "q3-plan.md"],
      ["rename", "plan", "--title", "Q3 plan", "--file", "q3-plan.md"],
      ["rename", "plan", "--address", "q3-plan", "--file", "q3-plan.md"],
    ]) {
      await assert.rejects(runAsync(args, env), (e) => words.test(e.stderr), args.join(" "));
    }
    assert.equal(seen.length, 0, "nothing reached the server");
  });
});

test("rename --file with no name is refused with the usage", () => {
  const offline = { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" };
  const usage = /usage: bikeshed rename <id> <title>, or bikeshed rename <id> \[--title <title>\] \[--address <address>\], or bikeshed rename <id> --file <name>/;
  for (const args of [["rename", "plan", "--file"], ["rename", "plan", "--file", ""], ["rename", "--file", "q3-plan.md"]]) {
    assert.throws(() => run(args, offline), (e) => e.status === 1 && usage.test(e.stderr), args.join(" "));
  }
});

test("--file belongs to get and rename alone", () => {
  const offline = { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" };
  for (const name of ["publish", "update", "fork", "mv", "comments", "rename-folder"]) {
    assert.throws(() => run([name, "plan", "x", "--file", "a.md"], offline), (e) => e.status === 1 && new RegExp(`--file is not supported by ${name}`).test(e.stderr), name);
  }
  const help = run(["--help"]);
  const words = (text) => text.replace(/\s+/g, " ");
  assert.match(words(help), /bikeshed rename <id> --file <name> rename a synced document's file, here and on GitHub; only its editors can/);
  assert.match(words(help), /--file <path> with get: one file of the version; a binary one prints its size and SHA-256 unless --out saves it; with rename: a synced document's new file name/);
  assert.match(words(help), /--out <file\|dir> with get: save what it reads there, as stored, rather than print it; a folder keeps the file's own name; - writes it to stdout/);
  assert.match(words(help), /--force with get --out: replace a file that is already there/);
});

test("--address belongs to rename alone", () => {
  assert.throws(
    () => run(["publish", "x.md", "--address", "q3-plan"], { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" }),
    (e) => e.status !== 0 && /--address is not supported by publish/.test(e.stderr),
  );
  assert.match(run(["--help"]), /bikeshed rename <id> --address <new>/);
  assert.doesNotMatch(run(["--help"]), /its address stays/, "the help no longer promises the address never moves");
});

test("resolve and reopen name the thread, and carry a link's key", async () => {
  await withServer(rpcOk({ threadId: "t1", version: "v2", resolved: true }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["resolve", "plan", "t1"], env);
    assert.equal(seen[0].body.params.name, "resolve_thread");
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", threadId: "t1" });
    assert.match(stdout, /resolved t1/);

    await runAsync(["reopen", "https://bikeshed.example/d/plan?k=tok_0123456789abcdefghijk", "t1", "--json"], env);
    assert.equal(seen[1].body.params.name, "reopen_thread");
    assert.deepEqual(seen[1].body.params.arguments, { id: "plan", k: "tok_0123456789abcdefghijk", threadId: "t1" });
  });
});

test("resolve and reopen want exactly a document and a thread", () => {
  for (const args of [["resolve", "plan"], ["reopen", "plan"], ["resolve", "plan", "t1", "extra"]]) {
    assert.throws(
      () => run(args, { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" }),
      (e) => e.status !== 0 && new RegExp(`usage: bikeshed ${args[0]} <id> <thread>`).test(e.stderr),
      args.join(" "),
    );
  }
});

test("reject names the suggestion, sends a reason only when given, and never a link's key", async () => {
  await withServer(rpcOk({ threadId: "s1", version: "v2", state: "rejected" }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["reject", "plan", "s1"], env);
    assert.equal(seen[0].body.params.name, "reject_suggestion");
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", threadId: "s1" });
    assert.match(stdout, /rejected s1/);

    await runAsync(
      ["reject", "https://bikeshed.example/d/plan?k=tok_0123456789abcdefghijk", "s1", "--reason", "Already in section 3.", "--json"],
      env,
    );
    assert.deepEqual(seen[1].body.params.arguments, { id: "plan", threadId: "s1", reason: "Already in section 3." });
  });
});

test("reject wants a document and a suggestion's thread", () => {
  for (const args of [["reject", "plan"], ["reject", "plan", "s1", "extra"]]) {
    assert.throws(
      () => run(args, { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" }),
      (e) => e.status !== 0 && /usage: bikeshed reject <id> <thread>/.test(e.stderr),
      args.join(" "),
    );
  }
});

test("accept and commit name the document by its id, and accept the suggestion's thread", async () => {
  await withServer(rpcOk({ threadId: "s1", version: "v2", state: "accepted", inDraft: true, versionId: "v3", deduped: false }), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const accepted = await runAsync(["accept", "https://bikeshed.example/d/plan?k=tok_0123456789abcdefghijk", "s1"], env);
    assert.equal(seen[0].body.params.name, "accept_suggestion");
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", threadId: "s1" });
    assert.match(accepted.stdout, /accepted s1; the change is in the draft/);

    const published = await runAsync(["commit", "plan"], env);
    assert.equal(seen[1].body.params.name, "commit_draft");
    assert.deepEqual(seen[1].body.params.arguments, { id: "plan" });
    assert.match(published.stdout, /published v3/);
  });
});

test("accept wants a thread, and commit only a document", () => {
  for (const [args, usage] of [
    [["accept", "plan"], /usage: bikeshed accept <id> <thread>/],
    [["commit"], /usage: bikeshed commit <id>/],
    [["commit", "plan", "extra"], /usage: bikeshed commit <id>/],
  ]) {
    assert.throws(
      () => run(args, { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" }),
      (e) => e.status !== 0 && usage.test(e.stderr),
      args.join(" "),
    );
  }
});

// --- Watching a document: changes, folder, update --base (SPEC §19) --------

/** A JSON-RPC server answering each call with the next result in turn. */
const rpcSeq = (results) => {
  let i = 0;
  return (req, res) => {
    res.setHeader("Content-Type", "application/json");
    const result = results[Math.min(i++, results.length - 1)];
    res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: result } }));
  };
};

const CHANGE = {
  type: "comment.added",
  at: "2026-10-09T12:00:00.000Z",
  by: "ana@example.com",
  channel: "web",
  threadId: "t1",
  quote: "a single weekend",
  body: "Is the fortnight in this?",
};

test("changes wants --since, and says what it may be", () => {
  assert.throws(
    () => run(["changes", "plan"], { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" }),
    (e) => e.status === 1 && /--since is required: .*"last".*"all"/s.test(e.stderr),
  );
});

test("changes prints what happened and the cursor to pass next, reading every page first", async () => {
  const pages = [
    { cursor: "c1", more: true, events: [CHANGE], needsReply: [], state: {} },
    { cursor: "c2", more: false, events: [{ ...CHANGE, body: "And egress?", channel: "app", via: "“Claude” (connected app)" }], needsReply: ["t1"], state: {} },
  ];
  await withServer(rpcSeq(pages), async (origin, seen) => {
    const env = { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" };
    const { stdout } = await runAsync(["changes", "https://bikeshed.example/d/plan?k=tok_0123456789abcdefghijk", "--since", "c0"], env);
    assert.equal(seen[0].body.params.name, "get_changes");
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", k: "tok_0123456789abcdefghijk", since: "c0" });
    assert.equal(seen.length, 2, "changes reads every page before printing");
    assert.equal(seen[1].body.params.arguments.since, "c1", "the next page starts where the last ended");
    assert.match(stdout, /comment\.added {2}ana@example\.com {2}\(t1\) “a single weekend”: Is the fortnight in this\?/);
    assert.match(stdout, /And egress\?/);
    assert.match(stdout, /ana@example\.com \[via “Claude” \(connected app\)\]/, "what acted, in the words stored when it did");
    assert.match(stdout, /waiting on a reply: t1/);
    assert.match(stdout, /next: --since c2\n$/);
  });
  await withServer(rpcSeq(pages), async (origin) => {
    const { stdout } = await runAsync(["changes", "plan", "--since", "c0", "--json"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    const result = JSON.parse(stdout);
    assert.equal(result.cursor, "c2");
    assert.equal(result.events.length, 2);
  });
});

test("changes --wait returns as soon as something has happened", async () => {
  await withServer(rpcSeq([{ cursor: "c1", more: false, events: [CHANGE], needsReply: ["t1"], retryAfter: 60, state: {} }]), async (origin, seen) => {
    const { stdout } = await runAsync(["changes", "plan", "--since", "last", "--wait"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.equal(seen.length, 1);
    assert.match(stdout, /comment\.added/);
  });
});

test("changes --wait gives up with exit 3, and prints the cursor to resume from", async () => {
  await withServer(rpcSeq([{ cursor: "c9", more: false, events: [], needsReply: [], retryAfter: 60, state: {} }]), async (origin) => {
    await assert.rejects(
      runAsync(["changes", "plan", "--since", "c8", "--wait", "--timeout", "0"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" }),
      (e) => e.code === 3 && /nothing new before the timeout/.test(e.stdout) && /next: --since c9/.test(e.stdout),
    );
  });
});

test("changes interval floor refuses a wait whose remaining deadline is shorter, without another check", async () => {
  await withServer(rpcSeq([{ cursor: "c9", more: false, events: [], needsReply: [], retryAfter: 0, state: {} }]), async (origin, seen) => {
    await assert.rejects(
      runAsync(["changes", "plan", "--since", "c8", "--wait", "--interval", "1", "--timeout", "1.5", "--json"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" }),
      (e) => e.code === 3 && JSON.parse(e.stdout).cursor === "c9",
    );
    assert.equal(seen.length, 1, "the 30-second floor cannot fit: no second check");
  });
});

test("folder says who can read a folder, by name, and teams only by theirs", async () => {
  const result = {
    id: "f1", name: "Reviews", path: "Engineering/Reviews", owner: "owner@example.com", readers: 7,
    people: ["ana@example.com", "bo@example.com"], morePeople: 5, teams: ["Platform", "a team you are not in"],
    editors: ["owner@example.com"], moreEditors: 0, canWrite: true,
  };
  await withServer(rpcOk(result), async (origin, seen) => {
    const { stdout } = await runAsync(["folder", "f1"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.equal(seen[0].body.params.name, "get_folder");
    assert.deepEqual(seen[0].body.params.arguments, { id: "f1" });
    assert.match(stdout, /^Engineering\/Reviews {2}f1\n7 can read it:\n {2}ana@example\.com\n {2}bo@example\.com\n {2}and 5 more\nteams: Platform, a team you are not in/);
  });
});

/** A list_folders server that answers each call with the next of `pages`, and the last one after that. */
const folderPages = (pages) => {
  let n = 0;
  return (req, res) => rpcOk(pages[Math.min(n++, pages.length - 1)])(req, res);
};
const row = (id, path, extra = {}) => ({ id, name: path.split("/").pop(), path, parent: null, canWrite: true, readers: 1, shared: false, space: "Documents", ...extra });

test("folders reads every page and prints them as one tree, sending --parent with each call", async () => {
  // The second page holds a child of a root on the first: printed together, in path order.
  const pages = [
    { folders: [row("a", "Alpha"), row("b", "Beta")], truncated: true, nextCursor: "c1" },
    { folders: [row("a1", "Alpha/Inner", { parent: "a" })], truncated: false },
  ];
  await withServer(folderPages(pages), async (origin, seen) => {
    const { stdout } = await runAsync(["folders", "--parent", "top"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.deepEqual(seen.map((s) => s.body.params.arguments), [{ parent: "top" }, { parent: "top", cursor: "c1" }]);
    assert.deepEqual(stdout.trim().split("\n").map((l) => l.trim().split(/\s+/).slice(0, 2).join(" ")), ["Alpha a", "Inner a1", "Beta b"]);
    assert.match(stdout, /^ {2}Inner /m, "a child is indented under its root");
    assert.doesNotMatch(stdout, /more folders/);
  });
});

test("folders stops on a cursor it has seen, and says when a deployment too old to page left folders out", async () => {
  const looping = [{ folders: [row("a", "Alpha")], truncated: true, nextCursor: "same" }];
  await withServer(folderPages(looping), async (origin, seen) => {
    const { stdout } = await runAsync(["folders"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.equal(seen.length, 2, "the repeated cursor is not asked for again");
    assert.match(stdout, /There are more folders than this listing shows/);
  });
  const old = [{ folders: [row("a", "Alpha")], truncated: true }];
  await withServer(folderPages(old), async (origin, seen) => {
    const { stdout } = await runAsync(["folders", "--json"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.equal(seen.length, 1);
    assert.deepEqual(JSON.parse(stdout), { folders: [row("a", "Alpha")], truncated: true });
  });
});

test("update --base sends the version it revised, by either path", async () => {
  await withServer(rpcOk({ versionId: "v4", deduped: false, fileCount: 1, bytes: 3, threadsLeftBehind: 0 }), async (origin, seen) => {
    const dir = mkdtempSync(join(tmpdir(), "bshd-base-"));
    try {
      writeFileSync(join(dir, "plan.md"), "# Plan");
      await runAsync(["update", "plan", join(dir, "plan.md"), "--base", "v3", "--json"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
      assert.equal(seen[0].body.params.arguments.baseVersion, "v3");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  const { seen } = await updateWithZip("deck", ["--base", "v2"]);
  assert.equal(seen[0].url.searchParams.get("baseVersion"), "v2");
});

test("publish says where it filed the document and who can read it there", async () => {
  const dir = mkdtempSync(join(tmpdir(), "bshd-where-"));
  try {
    writeFileSync(join(dir, "plan.md"), "# Plan");
    await withServer(
      (req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({
          docId: "plan", versionId: "v1", fileCount: 1, bytes: 6,
          filedIn: { id: "f1", path: "Engineering/Reviews" },
          access: { readers: 7, people: [], morePeople: 0, teams: [], alsoReadableBy: "anyone with the link" },
          cursor: "c0",
        }));
      },
      async (origin) => {
        const { stdout } = await runAsync(["publish", join(dir, "plan.md")], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
        assert.match(stdout, /filed in Engineering\/Reviews: 7 people can read it, and anyone with the link/);
        const json = await runAsync(["publish", join(dir, "plan.md"), "--json"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
        assert.equal(JSON.parse(json.stdout).cursor, "c0", "--json carries the cursor to watch from");
      },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("management commands preserve sparse patches and map explicit folder destinations", async () => {
  const cases = [
    [["access", "document", "https://example.test/d/doc?k=secret"], "get_document_access", { id: "doc" }],
    [["access", "folder", "f", "--add", "a@example.com,team:design", "--role", "approver", "--remove", "old@example.com"], "set_folder_access", { id: "f", add: [{ principal: "a@example.com", role: "approver" }, { principal: "team:design", role: "approver" }], remove: ["old@example.com"] }],
    [["access", "folder", "f"], "get_folder_access", { id: "f" }],
    [["access", "document", "doc", "--remove", "a@example.com"], "set_document_access", { id: "doc", remove: ["a@example.com"] }],
    // Its owner's switch, alone or with a grant, and a filing's three forms.
    [["access", "document", "doc", "--reshare", "off"], "set_document_access", { id: "doc", reshare: false }],
    [["access", "document", "doc", "--reshare", "on", "--add", "a@example.com", "--role", "editor"], "set_document_access", { id: "doc", add: [{ principal: "a@example.com", role: "editor" }], reshare: true }],
    [["mv", "doc", "mine", "--role", "none", "--dry-run"], "move_document", { id: "doc", folder: "mine", role: "none", dryRun: true }],
    [["mv", "doc", "--from", "theirs"], "move_document", { id: "doc", removeFrom: "theirs" }],
    [["visibility", "doc"], "get_document_access", { id: "doc" }],
    [["visibility", "doc", "unlisted"], "set_document_visibility", { id: "doc", visibility: "unlisted" }],
    [["visibility", "doc", "--expires", "none", "--public-edit", "false"], "set_document_visibility", { id: "doc", publicEdit: false, expiresAt: null }],
    [["visibility", "doc", "--expires", "2027-01-01T00:00:00Z"], "set_document_visibility", { id: "doc", expiresAt: Date.UTC(2027, 0, 1) }],
    // A folder's level and date; its link works in place of the id, and a
    // document called "folder" is still reachable alone or by naming its kind.
    [["visibility", "folder", "f1"], "get_folder_access", { id: "f1" }],
    [["visibility", "folder", "https://example.test/folder/f1?k=fkey", "public"], "set_folder_visibility", { id: "f1", visibility: "public" }],
    [["visibility", "folder", "f1", "--expires", "none"], "set_folder_visibility", { id: "f1", expiresAt: null }],
    [["visibility", "folder"], "get_document_access", { id: "folder" }],
    [["visibility", "document", "folder", "unlisted"], "set_document_visibility", { id: "folder", visibility: "unlisted" }],
    [["folder", "https://example.test/folder/f1?k=fkey"], "get_folder", { id: "f1", k: "fkey" }],
    [["folder", "f1"], "get_folder", { id: "f1" }],
    [["rename-folder", "f", "Reviews"], "rename_folder", { id: "f", name: "Reviews" }],
    [["move-folder", "f", "root"], "move_folder", { id: "f" }],
    [["move-folder", "f", "parent"], "move_folder", { id: "f", parent: "parent" }],
    [["delete-folder", "f"], "delete_folder", { id: "f" }],
    // The Trash: a document by id or by its link, a folder by id or link, and bare `trash` lists it.
    [["trash", "doc"], "trash_document", { id: "doc" }],
    [["trash", "https://example.test/d/doc?k=key"], "trash_document", { id: "doc" }],
    [["trash", "folder", "https://example.test/folder/f1?k=fkey"], "delete_folder", { id: "f1" }],
    [["trash"], "list_trash", {}],
    [["restore", "doc"], "restore_from_trash", { id: "doc", kind: "document" }],
    [["restore", "folder", "f1"], "restore_from_trash", { id: "f1", kind: "folder" }],
  ];
  await withServer(rpcOk({ ok: true }), async (origin, seen) => {
    for (const [args] of cases) await runAsync([...args, "--json", "--origin", origin, "--token", "test"]);
    assert.deepEqual(seen.map(r => r.body.params), cases.map(([, name, args]) => ({ name, arguments: args })));
  });
});

test("bare trash lists one Trash for every space, and each line says whether it is a document, a template, a design system or a folder", async () => {
  const at = Date.UTC(2026, 10, 1, 9, 30);
  const item = (kind, space, id, title) => ({ kind, space, id, title, trashedAt: at, deletesAt: at + 30 * 86_400_000, batch: "b", with: null, was: null });
  const trash = {
    documents: [item("document", "Templates", "cv", "CV"), item("document", "Design systems", "acme", "Acme"), item("document", "Documents", "memo", "Memo")],
    folders: [item("folder", "Templates", "letters", "Letters")],
  };
  await withServer(rpcOk(trash), async (origin) => {
    const { stdout } = await runAsync(["trash", "--origin", origin, "--token", "test"]);
    // Columns are two spaces apart or more; "design system" is one column.
    const kinds = Object.fromEntries(stdout.trim().split("\n").map((line) => line.split(/\s{2,}/)).map(([what, id]) => [id, what]));
    assert.deepEqual(kinds, { cv: "template", acme: "design system", memo: "document", letters: "folder" });
  });
  // A server from before spaces says nothing of them: everything not a folder is a document.
  await withServer(rpcOk({ documents: [{ ...item("document", undefined, "old", "Old") }], folders: [] }), async (origin) => {
    const { stdout } = await runAsync(["trash", "--origin", origin, "--token", "test"]);
    assert.match(stdout, /^document\s+old\s/);
  });
});

test("bare trash says of a built-in that it is one, beside what it is, as a superadmin's Trash lists them", async () => {
  const at = Date.UTC(2026, 10, 1, 9, 30);
  const item = (kind, space, id, builtIn) => ({ kind, space, id, title: id, trashedAt: at, deletesAt: at, batch: "b", with: null, was: null, builtIn });
  const trash = {
    documents: [item("document", "Templates", "cv", true), item("document", "Documents", "memo", false)],
    folders: [item("folder", "Design systems", "builtin-d", true)],
  };
  await withServer(rpcOk(trash), async (origin) => {
    const { stdout } = await runAsync(["trash", "--origin", origin, "--token", "test"]);
    const kinds = Object.fromEntries(stdout.trim().split("\n").map((line) => line.split(/\s{2,}/)).map(([what, id]) => [id, what]));
    assert.deepEqual(kinds, { cv: "template · built in", memo: "document", "builtin-d": "folder · built in" });
  });
});

test("invalid management commands fail before reaching the server", async () => {
  await withServer(rpcOk({}), async (origin, seen) => {
    const cases = [
      ["access", "document", "d", "--add", "a@example.com"],
      ["access", "folder", "f", "--add", "a@example.com", "--role", "owner"],
      ["access", "document", "d", "--remove", "a@example.com,"],
      ["visibility", "d", "--public-edit", "yes"],
      ["visibility", "d", "--expires", "2027-01-01"],
      ["visibility", "folder", "f1", "--public-edit", "true"],
      ["folder", "https://example.test/d/doc?k=x"],
      ["move-folder", "f"], ["delete-folder", "f", "extra"],
      ["trash", "doc", "extra"], ["trash", "folder"], ["restore"], ["restore", "folder"], ["restore", "a", "b"],
    ];
    const failed = [];
    for (const args of cases) {
      try { await runAsync([...args, "--json", "--origin", origin, "--token", "test"]); failed.push(false); }
      catch (error) { failed.push(error.code === 1); }
    }
    assert.deepEqual({ failed, seen }, { failed: cases.map(() => true), seen: [] });
  });
});

test("access says what you may change and where other people filed it", async () => {
  const result = { id: "d", kind: "document", owner: "owner@example.com", direct: { viewers: [] }, inherited: [], effective: { members: ["owner@example.com"] }, visibility: "private", publicEdit: false, expiresAt: null, url: "https://example.test/d/d",
    reshare: true, may: { role: "editor", share: true, upTo: "editor", general: false },
    placements: [{ folderId: "f1", path: "Design", by: "bob@example.com", role: "viewer", people: ["a@example.com", "b@example.com"] }, { folderId: "f2", path: "…", by: null, role: null, people: [] }] };
  await withServer(rpcOk(result), async origin => {
    const { stdout } = await runAsync(["access", "document", "d", "--origin", origin, "--token", "test"]);
    assert.match(stdout, /^document d — owner: owner@example\.com\nyou can edit; you may share it, up to can edit\neditors and approvers can share it: yes\n/);
    assert.match(stdout, /\nfiled in Design \(folder:f1\) by bob@example\.com: its people can read \(2\)\n/);
    assert.match(stdout, /\nfiled in a folder you cannot open \(folder:f2\) by someone: listed only\n/);
  });
});

test("mv says a filing is not a move, and what a dry run would give", async () => {
  const outcome = { id: "d", kind: "placed", folder: "mine", role: "viewer", dryRun: true, placed: true, gains: [{ email: "pal@example.com", to: "viewer" }], loses: [] };
  await withServer(rpcOk(outcome), async origin => {
    const { stdout } = await runAsync(["mv", "d", "mine", "--dry-run", "--origin", origin, "--token", "test"]);
    assert.equal(stdout, "would file d in mine; it stays where its owner keeps it\nthat folder's people can read, each no more than they can there\n  + pal@example.com can read\n");
  });
});

test("mv refuses a filing it cannot send", async () => {
  for (const args of [["mv", "d", "mine", "--role", "owner"], ["mv", "d", "mine", "--from", "theirs"], ["mv", "d", "--from", "theirs", "--role", "viewer"], ["access", "folder", "f", "--reshare", "off"], ["access", "document", "d", "--reshare", "maybe"], ["get", "d", "--dry-run"]]) {
    await assert.rejects(runAsync(args, { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" }), (err) => {
      assert.notEqual(err.code, 0, args.join(" "));
      assert.match(err.stderr, /usage: bikeshed mv|--role must be|--reshare is a document's setting|--reshare must be on or off|--dry-run is not supported by get/, args.join(" "));
      return true;
    });
  }
});

test("management human output explains inherited grants and returns the actual sharing URL", async () => {
  const result = { id: "d", kind: "document", owner: "owner@example.com", direct: { viewers: [] }, inherited: [{ principal: "reader@example.com", role: "viewer", path: "Team" }], effective: { members: ["owner@example.com", "reader@example.com"] }, visibility: "unlisted", publicEdit: false, expiresAt: null, url: "https://example.test/d/d?k=actual" };
  await withServer(rpcOk(result), async origin => {
    const { stdout } = await runAsync(["access", "document", "d", "--origin", origin, "--token", "test"]);
    assert.equal(stdout, "document d — owner: owner@example.com\nviewers: none\ninherited viewer: reader@example.com via Team\nmembers: owner@example.com, reader@example.com\nvisibility: unlisted; open editing: off; expires: never\nhttps://example.test/d/d?k=actual\n");
  });
});

test("the Trash lists each item with the day it is deleted forever", async () => {
  const at = Date.UTC(2026, 9, 30, 9, 15);
  const result = { documents: [{ kind: "document", id: "memo", title: "Memo", trashedAt: at, deletesAt: at + 30 * 86_400_000, batch: "b", with: { folderId: "q3", name: "Q3" }, was: "q3" }], folders: [] };
  await withServer(rpcOk(result), async origin => {
    const { stdout } = await runAsync(["trash", "--origin", origin, "--token", "test"]);
    assert.equal(stdout, "document  memo  2026-10-30 09:15  Memo  (with folder “Q3”)  deleted forever 2026-11-29\n");
  });
});

test("versions follows every history page and preserves its current-version metadata", async () => {
  let page = 0;
  await withServer((req, res) => {
    rpcOk({ currentVersion: "v3", versions: page++ ? [{ version: "v1" }] : [{ version: "v3" }, { version: "v2" }], nextCursor: page === 1 ? "v2" : null })(req, res);
  }, async (origin, seen) => {
    const result = await runAsync(["versions", "d1", "--all", "--limit", "2", "--json"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.deepEqual(JSON.parse(result.stdout).versions.map(v => v.version), ["v3", "v2", "v1"]);
    assert.equal(JSON.parse(result.stdout).currentVersion, "v3");
    assert.deepEqual(seen.map(s => s.body.params.arguments.cursor), [undefined, "v2"]);
  });
});
test("versions says who published each and through what, or only how it arrived when that is all it is told", async () => {
  const versions = [
    { version: "v2", isCurrent: true, publishedAt: "2026-10-29T12:00:00.000Z", origin: "upload", automated: true, publishedBy: "ana@example.com", channel: "cli", via: "CLI on mbp", label: "v2" },
    { version: "v1", publishedAt: "2026-10-28T12:00:00.000Z", origin: "edit", automated: false, label: "v1" },
  ];
  await withServer(rpcOk({ currentVersion: "v2", versions, nextCursor: null }), async (origin) => {
    const { stdout } = await runAsync(["versions", "d1"], { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
    assert.match(stdout, /\* v2 {2}2026-10-29T12:00:00\.000Z {2}upload {2}ana@example\.com via CLI on mbp {2}v2/);
    assert.match(stdout, / {2}v1 {2}2026-10-28T12:00:00\.000Z {2}edit {4}v1/, "a person in the browser needs no words");
  });
});

test("conflicting or unsupported version selectors fail before a request", async () => {
  await withServer(rpcOk({}), async (origin, seen) => {
    for (const args of [["get", "https://example.com/d/d1/v1", "--version", "v2"], ["reply", "https://example.com/d/d1/v1", "t1", "text", "--version", "v2"], ["lineage", "d1", "--version", "v1"], ["get", "d1", "--base", "v1"]]) {
      await assert.rejects(runAsync(args, { BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" }));
    }
    assert.equal(seen.length, 0);
  });
});

test("a folder opened by its link lists what it holds, with each document's link, and nobody who reads it", async () => {
  const result = {
    folderId: "sub", name: "Sub", visibility: "unlisted", expiresAt: null, viaLink: true,
    path: [{ folderId: "top", name: "Top" }, { folderId: "sub", name: "Sub" }],
    folders: [{ folderId: "deep", name: "Drafts" }],
    documents: [{ docId: "memo", title: "Memo", url: "https://example.test/d/memo?k=fkey" }],
    truncated: false,
  };
  await withServer(rpcOk(result), async (origin) => {
    const { stdout } = await runAsync(["folder", "https://example.test/folder/sub?k=fkey", "--origin", origin, "--token", "test"]);
    assert.equal(stdout, "Top/Sub  sub  (read-only, through its link)\n  Drafts/  deep\n  Memo  https://example.test/d/memo?k=fkey\n");
  });
});

test("a folder's settings print without open editing, and a document says which folder reaches it", async () => {
  const folderResult = { id: "f1", kind: "folder", owner: "owner@example.com", direct: { viewers: [] }, inherited: [], inheritedReach: [], effective: { members: ["owner@example.com"] }, visibility: "public", expiresAt: null, url: "https://example.test/folder/f1" };
  await withServer(rpcOk(folderResult), async (origin) => {
    const { stdout } = await runAsync(["visibility", "folder", "f1", "--origin", origin, "--token", "test"]);
    assert.equal(stdout, "visibility: public; link ends: never\nhttps://example.test/folder/f1\n");
  });
  const docResult = { id: "d", kind: "document", owner: "owner@example.com", direct: { viewers: [] }, inherited: [], inheritedReach: [{ folderId: "f1", path: "Planning", visibility: "unlisted", expiresAt: Date.UTC(2027, 0, 1) }], effective: { members: ["owner@example.com"] }, visibility: "private", publicEdit: false, expiresAt: null, url: "https://example.test/d/d" };
  await withServer(rpcOk(docResult), async (origin) => {
    const { stdout } = await runAsync(["access", "document", "d", "--origin", origin, "--token", "test"]);
    assert.match(stdout, /readable by anyone with the folder's link through Planning, until 2027-01-01T00:00:00.000Z\n/);
  });
});

test("the config holding the token is created owner-only, not narrowed after the fact", async () => {
  // writeFileSync creates a file under the umask, usually 0644, so a chmod
  // after it leaves a moment in which anyone on the machine can read the
  // token. Creating it 0600 leaves none; the chmod narrows an older file.
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "src", "config.mjs"), "utf8");
  const body = src.slice(src.indexOf("export function writeConfig("), src.indexOf("\n}\n", src.indexOf("export function writeConfig(")));
  assert.match(body, /writeFileSync\(CONFIG_PATH, [^\n]*\{ mode: 0o600 \}\)/, "the token file is created 0600");
  if (process.platform === "win32") return;
  const home = mkdtempSync(join(tmpdir(), "bikeshed-mode-"));
  try {
    const script = `const { writeConfig } = await import(${JSON.stringify(new URL("../src/config.mjs", import.meta.url).href)}); writeConfig({ token: "bsk_x.y" });`;
    execFileSync(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, XDG_CONFIG_HOME: home } });
    const { statSync } = await import("node:fs");
    assert.equal(statSync(join(home, "bikeshed", "config.json")).mode & 0o777, 0o600);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// --- Templates, designs and notes (SPEC §25, §26) ------------------------------

const auth = (origin) => ({ BIKESHED_ORIGIN: origin, BIKESHED_TOKEN: "bsk_a.b" });
const offline = { BIKESHED_TOKEN: "bsk_a.b", BIKESHED_ORIGIN: "http://127.0.0.1:9" };

/** A throwaway directory holding `files`, removed after `body`. */
async function withFiles(files, body) {
  const dir = mkdtempSync(join(tmpdir(), "bshd-tpl-"));
  try {
    for (const [rel, data] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, rel)), { recursive: true });
      writeFileSync(join(dir, rel), data);
    }
    return await body(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** A deployment answering every request with `result` as plain JSON, as POST /publish does. */
const jsonOk = (result) => (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(result));
};

test("templates finds a design by its facets, and pages one list with --in and --cursor", async () => {
  const item = (id, title, extra = {}) => ({ id, kind: "design", title, description: null, folder: "Built in ▸ Bold and loud", updatedAt: null, ...extra });
  const paged = { items: [item("poster", "Poster"), item("zine", "Zine")], next: "25", total: 27, sources: { recent: 1, team: 0, yours: 0, builtIn: 27, folders: {} } };
  await withServer(rpcOk(paged), async (origin, seen) => {
    const { stdout } = await runAsync(["templates", "--space", "designs", "--facets", "ground:dark,energy:loud", "--in", "builtin", "--cursor", "0"], auth(origin));
    assert.deepEqual(seen[0].body.params.arguments, { space: "designs", facets: { ground: "dark", energy: "loud" }, source: "builtin", cursor: "0" });
    assert.match(stdout, /^ {2}poster +design +Poster {2}\[Built in ▸ Bold and loud\]\n {2}zine /);
    assert.match(stdout, /\n\n2 of 27; more with --cursor 25\n$/);
  });
  await withServer(rpcOk({ yours: [], shared: [], usedBefore: [], builtIn: [], recent: [item("poster", "Poster")] }), async (origin) => {
    const { stdout } = await runAsync(["templates", "--space", "designs"], auth(origin));
    assert.match(stdout, /^Applied lately\n {2}poster +design +Poster/, "the designs applied last come first");
  });
});

test("templates prints each list with id, kind, title and description, and --json prints the result", async () => {
  const item = (id, kind, title, extra = {}) => ({ id, kind, title, description: null, folder: null, owner: "ana@example.com", updatedAt: null, ...extra });
  const result = {
    yours: [item("q3-invoice", "template", "Invoice", { description: "A one-page invoice.", folder: "Finance", design: { id: "acme", title: "Acme" } })],
    shared: [],
    usedBefore: [item("acme", "design", "Acme")],
    builtIn: [item("weekly-update", "template", "Weekly update", { description: "What shipped.", folder: "Updates" })],
  };
  await withServer(rpcOk(result), async (origin, seen) => {
    const { stdout } = await runAsync(["templates", "weekly", "update", "--space", "templates"], auth(origin));
    assert.equal(seen[0].body.params.name, "list_templates");
    assert.deepEqual(seen[0].body.params.arguments, { query: "weekly update", space: "templates" });
    assert.match(stdout, /^Yours\n {2}q3-invoice +template Invoice {2}\[Finance\] {2}design: Acme\n {6}A one-page invoice\.\n/);
    assert.match(stdout, /\n\nUsed before\n {2}acme +design +Acme\n/);
    assert.match(stdout, /\n\nBuilt in\n {2}weekly-update +template Weekly update {2}\[Updates\]\n {6}What shipped\.\n/);
    assert.doesNotMatch(stdout, /Shared with you/, "an empty list is not printed");

    const json = await runAsync(["templates", "--json"], auth(origin));
    assert.deepEqual(seen[1].body.params.arguments, {});
    assert.deepEqual(JSON.parse(json.stdout), result);
  });
  assert.throws(() => run(["templates", "--space", "documents"], offline), (e) => e.status === 1 && /usage: bikeshed templates/.test(e.stderr));
  assert.throws(() => run(["templates", "--facets", "dark"], offline), (e) => e.status === 1 && /usage: bikeshed templates/.test(e.stderr));
  assert.throws(() => run(["templates", "--cursor", "25"], offline), (e) => e.status === 1 && /usage: bikeshed templates/.test(e.stderr), "a cursor pages one list");
});

test("publish --template sends the page to POST /publish?template=, with its note and design, and says what it wears and why", async () => {
  const made = {
    docId: "acme-invoice", versionId: "v1", fileCount: 3, bytes: 99,
    template: { id: "invoice", version: "v2", title: "Invoice" },
    design: { id: "acme", version: "v4", title: "Acme", reason: "folder" },
    unpublished: false,
  };
  await withFiles({ "page.html": "<h1>Acme invoice</h1>" }, (dir) =>
    withServer(jsonOk(made), async (origin, seen) => {
      const args = ["publish", join(dir, "page.html"), "--template", "invoice", "--note", "First draft", "--design", "acme", "--title", "Acme invoice"];
      const { stdout } = await runAsync(args, auth(origin));
      const url = new URL(seen[0].url, "http://x");
      assert.equal(url.pathname, "/publish");
      assert.equal(url.searchParams.get("template"), "invoice");
      assert.equal(url.searchParams.get("note"), "First draft");
      assert.equal(url.searchParams.get("design"), "acme");
      assert.equal(url.searchParams.get("title"), "Acme invoice");
      assert.equal(url.searchParams.get("filename"), "page.html");
      assert.equal(url.searchParams.has("space"), false);
      assert.equal(seen[0].body, "<h1>Acme invoice</h1>");
      assert.match(stdout, /^published acme-invoice v1 — /);
      assert.match(stdout, /\nTemplate: Invoice v2\n/);
      assert.match(stdout, /\nDesign: Acme v4 \(this folder's design\)\n/);
    }),
  );
});

test("publish --template refuses a folder or a .zip before sending anything", async () => {
  const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]);
  await withFiles({ "deck/index.html": "<h1>Deck</h1>", "deck.zip": zip, "bundle.bin": zip }, (dir) =>
    withServer(jsonOk({}), async (origin, seen) => {
      for (const [path, what] of [["deck", "folder"], ["deck.zip", "\\.zip"], ["bundle.bin", "\\.zip"]]) {
        await assert.rejects(runAsync(["publish", join(dir, path), "--template", "invoice"], auth(origin)), (e) => {
          assert.equal(e.code, 1);
          assert.match(e.stderr, new RegExp(`--template makes a document from the template's files and one page of yours: send a \\.md or \\.html, not a ${what}\\n`));
          return true;
        });
      }
      assert.equal(seen.length, 0);
    }),
  );
});

test("--as-template publishes into Templates, --space names a space, and they cannot disagree", async () => {
  assert.equal((await publishAgainst("tpl", ["--as-template", "--json"])).url.searchParams.get("space"), "templates");
  assert.equal((await publishAgainst("tpl", ["--space", "designs", "--json"])).url.searchParams.get("space"), "designs");
  assert.equal((await publishAgainst("tpl", ["--json"])).url.searchParams.has("space"), false);
  for (const [args, said] of [
    [["--as-template", "--space", "designs"], /--as-template publishes into Templates/],
    [["--template", "invoice", "--as-template"], /a document made from a template is a document/],
    [["--template"], /usage: bikeshed publish <page> --template <id>/],
  ]) {
    assert.throws(() => run(["publish", "whatever.md", ...args], offline), (e) => e.status === 1 && said.test(e.stderr), args.join(" "));
  }
});

test("a design system's publish prints its checks, each finding on its own line", async () => {
  const published = {
    docId: "acme", versionId: "v1", fileCount: 6, bytes: 999,
    checks: {
      name: "Acme", errors: 1, warnings: 2,
      findings: [
        { severity: "error", rule: "bikeshed/external-url", path: "DESIGN.md", message: "loads a stylesheet from another site" },
        { severity: "warning", rule: "bikeshed/font-not-shipped", message: "Inter is not shipped" },
        { severity: "warning", rule: "bikeshed/vocabulary-contrast", message: "on-surface on surface is 3.1:1" },
      ],
    },
  };
  await withFiles({ "DESIGN.md": "---\nname: Acme\n---\n" }, (dir) =>
    withServer(jsonOk(published), async (origin) => {
      const { stdout } = await runAsync(["publish", join(dir, "DESIGN.md")], auth(origin));
      assert.match(stdout, /\nChecks of Acme: 1 error, 2 warnings\n {2}error {2}bikeshed\/external-url {2}DESIGN\.md: loads a stylesheet from another site\n {2}warning {2}bikeshed\/font-not-shipped {2}Inter is not shipped\n {2}warning {2}bikeshed\/vocabulary-contrast {2}on-surface on surface is 3\.1:1\n/);
      assert.match(stdout, /No document can wear it until the errors are fixed/);
    }),
  );
});

test("a template's publish and update print what its AGENTS.md lacks, a line each", async () => {
  const warnings = [
    "AGENTS.md has no <making-a-document> part. Put its making part between <making-a-document> and </making-a-document>, each tag on a line of its own.",
    "AGENTS.md has no <working-on-the-document> part, so documents made from this template start with no instructions for agents.",
  ];
  await withFiles({ "invoice.md": "# Invoice" }, (dir) =>
    withServer(jsonOk({ docId: "invoice", versionId: "v1", fileCount: 2, bytes: 99, warnings }), async (origin) => {
      const { stdout } = await runAsync(["publish", join(dir, "invoice.md"), "--as-template"], auth(origin));
      assert.match(stdout, /\nWarning: AGENTS\.md has no <making-a-document> part\. [^\n]*\nWarning: AGENTS\.md has no <working-on-the-document> part, [^\n]*\n/);
    }),
  );
  await withServer(rpcOk({ versionId: "v2", deduped: false, fileCount: 2, bytes: 99, warnings }), async (origin) => {
    const { stdout } = await withFiles({ "invoice.md": "# Invoice" }, (dir) => runAsync(["update", "invoice", join(dir, "invoice.md")], auth(origin)));
    assert.match(stdout, /^published v2 [^\n]*\nWarning: AGENTS\.md has no <making-a-document> part\. [^\n]*\nWarning: AGENTS\.md has no <working-on-the-document> part, /m);
  });
});

test("update --note goes with the version, by either path", async () => {
  await withServer(rpcOk({ versionId: "v4", deduped: false, fileCount: 1, bytes: 3 }), async (origin, seen) => {
    await withFiles({ "plan.md": "# Plan" }, (dir) => runAsync(["update", "plan", join(dir, "plan.md"), "--note", "Tightened section 2", "--json"], auth(origin)));
    assert.equal(seen[0].body.params.name, "update_document");
    assert.equal(seen[0].body.params.arguments.note, "Tightened section 2");
  });
  assert.equal((await updateWithZip("deck", ["--note", "New charts"])).seen[0].url.searchParams.get("note"), "New charts");
  assert.equal((await updateWithZip("deck")).seen[0].url.searchParams.has("note"), false);
});

test("update sends a page-like file's name, and says when it replaced a file beside the page rather than the page", async () => {
  await withServer(rpcOk({ versionId: "v3", deduped: false, changes: { changed: 1, unchanged: 4, removed: 0 }, replaced: "legal/policies.html" }), async (origin, seen) => {
    const { stdout } = await withFiles({ "policies.html": "<!doctype html><p>new" }, (dir) => runAsync(["update", "site", join(dir, "policies.html")], auth(origin)));
    assert.equal(seen[0].body.params.name, "update_document");
    assert.equal(seen[0].body.params.arguments.name, "policies.html", "only its name, never the path it was read from");
    assert.equal(stdout, "published v3 — 1 file(s) changed, 4 unchanged\n  legal/policies.html replaced; the page is as it was\n");
  });
});

test("commit --note goes with the version", async () => {
  await withServer(rpcOk({ versionId: "v3", deduped: false }), async (origin, seen) => {
    await runAsync(["commit", "plan", "--base", "v2", "--note", "Accepted the review"], auth(origin));
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", baseVersion: "v2", note: "Accepted the review" });
  });
});

test("restyle sends the design alone, and prints the new version and its note", async () => {
  const restyled = { versionId: "v5", deduped: false, fileCount: 4, bytes: 9, design: { id: "acme", version: "v4", title: "Acme", reason: "chosen" } };
  await withServer(rpcOk(restyled), async (origin, seen) => {
    const link = "https://bikeshed.example/d/plan?k=tok_0123456789abcdefghijk";
    const { stdout } = await runAsync(["restyle", link, "acme", "--base", "v4", "--note", "House style"], auth(origin));
    assert.equal(seen[0].body.params.name, "update_document");
    // Alone: the deployment refuses a restyle that carries content or files.
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", k: "tok_0123456789abcdefghijk", design: "acme", baseVersion: "v4", note: "House style" });
    assert.equal(stdout, "published v5 — now wears Acme v4\nnote: House style\n");

    await runAsync(["restyle", "plan", "none", "--json"], auth(origin));
    assert.deepEqual(seen[1].body.params.arguments, { id: "plan", design: "none" });
  });
});

test("restyle prints the refusal while the review is open, and exits 1", async () => {
  const refused = (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { isError: true, content: [{ type: "text", text: "restyling waits for the review: 2 threads are open" }] } }));
  };
  await withServer(refused, async (origin) => {
    await assert.rejects(runAsync(["restyle", "plan", "acme"], auth(origin)), (e) => e.code === 1 && /error: restyling waits for the review: 2 threads are open/.test(e.stderr));
  });
  for (const args of [["restyle", "plan"], ["restyle", "plan", "acme", "extra"]]) {
    assert.throws(() => run(args, offline), (e) => e.status === 1 && /usage: bikeshed restyle <id> <design-id\|none>/.test(e.stderr), args.join(" "));
  }
});

test("folder-design sets a folder's design, or clears it", async () => {
  await withServer(rpcOk({ folderId: "f1", design: { id: "acme", title: "Acme" } }), async (origin, seen) => {
    const { stdout } = await runAsync(["folder-design", "https://example.test/folder/f1?k=fkey", "acme"], auth(origin));
    assert.equal(seen[0].body.params.name, "set_folder_design");
    assert.deepEqual(seen[0].body.params.arguments, { folder: "f1", design: "acme" });
    assert.match(stdout, /^f1: documents published into it, or into its subfolders, wear Acme\nDocuments already in it keep their look/);
    await runAsync(["folder-design", "f1", "none", "--json"], auth(origin));
    assert.deepEqual(seen[1].body.params.arguments, { folder: "f1", design: "none" });
  });
});

test("mkdir --space sends the space", async () => {
  await withServer(rpcOk({ folderId: "f2", name: "Invoices", space: "Templates" }), async (origin, seen) => {
    const { stdout } = await runAsync(["mkdir", "Invoices", "--space", "templates"], auth(origin));
    assert.deepEqual(seen[0].body.params.arguments, { name: "Invoices", space: "templates" });
    assert.equal(stdout, "Invoices  f2  in Templates\n");
  });
});

test("get --file prints a text file whole, every page from the first page's version", async () => {
  const pages = ["## Rules\n\n- Recheck ", "the totals.\n"];
  let seen = [];
  await withServer(
    (req, res) => {
      const asked = seen[seen.length - 1].body.params.arguments;
      rpcOk(asked.offset
        ? { id: "plan", version: "v3", path: "AGENTS.md", truncated: false, total: 30, file: pages[1] }
        : { id: "plan", version: "v3", path: "AGENTS.md", truncated: true, total: 30, nextOffset: pages[0].length, file: pages[0] })(req, res);
    },
    async (origin, requests) => {
      seen = requests;
      const { stdout } = await runAsync(["get", "plan", "--file", "AGENTS.md"], auth(origin));
      assert.equal(stdout, pages.join(""));
      assert.deepEqual(requests.map((r) => r.body.params.arguments), [
        { id: "plan", path: "AGENTS.md" },
        { id: "plan", version: "v3", path: "AGENTS.md", offset: pages[0].length },
      ]);
      const json = JSON.parse((await runAsync(["get", "plan", "--file", "AGENTS.md", "--json"], auth(origin))).stdout);
      assert.equal(json.file, pages.join(""));
      assert.equal(json.truncated, false);
    },
  );
});

test("get prints a document's instructions for agents first, on stderr, and leaves stdout the page", async () => {
  // An agent cannot read a document without its rules (SPEC §26), and
  // `get --source > page.md` must still be the page, byte for byte.
  const agents = { path: "AGENTS.md", version: "v3", rule: "AGENTS.md comes first.", instructions: "# Instructions for agents\n\n## Rules\n\n- Recheck every total.\n" };
  await withServer(rpcOk({ id: "inv", version: "v3", truncated: false, total: 12, agents, source: "<p>Invoice</p>" }), async (origin) => {
    const { stdout, stderr } = await runAsync(["get", "inv", "--source"], auth(origin));
    assert.equal(stdout, "<p>Invoice</p>");
    assert.match(stderr, /^Instructions for agents \(AGENTS\.md, v3\)\. Read and follow them before you change anything:\n\n# Instructions for agents\n\n## Rules\n\n- Recheck every total\.\n/);
    const json = JSON.parse((await runAsync(["get", "inv", "--source", "--json"], auth(origin))).stdout);
    assert.deepEqual(json.agents, agents, "--json carries them as the deployment sent them");
  });
  await withServer(rpcOk({ id: "plain", version: "v1", truncated: false, total: 5, source: "<p>x</p>" }), async (origin) => {
    const { stderr } = await runAsync(["get", "plain", "--source"], auth(origin));
    assert.doesNotMatch(stderr, /Instructions for agents/, "a document without one says nothing");
  });
});

test("get --file prints a binary file's size and hash, never its bytes, and says how to save it", async () => {
  const sha256 = "a".repeat(64);
  await withServer(rpcOk({ id: "plan", version: "v3", path: "img/chart.png", binary: true, size: 2048, sha256 }), async (origin, seen) => {
    const { stdout, stderr } = await runAsync(["get", "plan", "--file", "img/chart.png"], auth(origin));
    assert.deepEqual(seen[0].body.params.arguments, { id: "plan", path: "img/chart.png" });
    assert.equal(stdout, `img/chart.png  2048 bytes  sha256 ${sha256}\n`);
    assert.match(stderr, /Not printed, because it is not a text file\. `bikeshed get plan --file img\/chart\.png --out <file\|dir>` saves it/);
  });
  assert.throws(() => run(["get", "plan", "--file", "a.md", "--source"], offline), (e) => e.status === 1 && /give one/.test(e.stderr));
});

// --- get --out: what it reads, saved as stored -------------------------------

/** Bytes no UTF-8 round trip survives, so a client that decodes them fails on equality. */
const PICTURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xfe, 0x00, 0xc3, 0x28, 0x80]);

/** A deployment holding one picture, `references/mood.png`, and a text file beside it. */
function storedFiles(req, res, body) {
  if (req.url.startsWith("/content/")) {
    const files = { "/content/brand/v3/references/mood.png": PICTURE, "/content/brand/v3/notes/brief.md": Buffer.from("# Brief — é\n") };
    if (!(req.url in files)) {
      res.statusCode = 404;
      return res.end();
    }
    return res.end(files[req.url]);
  }
  rpcOk(
    body?.params?.arguments?.path === "references/mood.png"
      ? { id: "brand", version: "v3", path: "references/mood.png", binary: true, size: PICTURE.length, sha256: "b".repeat(64) }
      : { id: "brand", version: "v3", path: "notes/brief.md", truncated: false, total: 11, file: "# Brief — é\n" },
  )(req, res);
}

async function withStore(body) {
  const dir = mkdtempSync(join(tmpdir(), "bikeshed-out-"));
  let requests = [];
  try {
    // withServer has read each request's body into `seen` before it asks for an answer.
    await withServer(
      (req, res) => storedFiles(req, res, requests[requests.length - 1]?.body),
      async (origin, seen) => {
        requests = seen;
        await body(origin, dir, seen);
      },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Every argument a run sent to get_document, in order. */
const asked = (seen) => seen.filter((r) => r.body?.params).map((r) => r.body.params.arguments);

test("get --file --out saves a binary into a folder under its own name, byte for byte", async () => {
  await withStore(async (origin, dir, seen) => {
    const { stdout } = await runAsync(["get", "brand", "--file", "references/mood.png", "--out", `${dir}/refs/`], auth(origin));
    const saved = join(dir, "refs", "mood.png");
    assert.ok(readFileSync(saved).equals(PICTURE), "the saved bytes are not the stored ones");
    assert.equal(stdout, `Saved mood.png to ${saved}, ${PICTURE.length} bytes.\n`);
    assert.deepEqual(asked(seen), [{ id: "brand", path: "references/mood.png" }]);
    assert.ok(seen.some((r) => r.url === "/content/brand/v3/references/mood.png"), "read at the version get_document named");
  });
});

test("get --out names the file itself, makes its folder, and never replaces one without --force", async () => {
  await withStore(async (origin, dir) => {
    const target = join(dir, "new", "board.png");
    await runAsync(["get", "brand", "--file", "references/mood.png", "--out", target], auth(origin));
    assert.ok(readFileSync(target).equals(PICTURE));
    writeFileSync(target, "mine");
    await assert.rejects(
      runAsync(["get", "brand", "--file", "references/mood.png", "--out", target], auth(origin)),
      (e) => e.code === 1 && /is already there; --force replaces it/.test(e.stderr),
    );
    assert.equal(readFileSync(target, "utf8"), "mine", "a file that was there was replaced without --force");
    await runAsync(["get", "brand", "--file", "references/mood.png", "--out", target, "--force"], auth(origin));
    assert.ok(readFileSync(target).equals(PICTURE), "--force did not replace it");
  });
});

test("get --out - writes the bytes alone to stdout, and --json says where a file went", async () => {
  await withStore(async (origin, dir) => {
    const { stdout } = await promisify(execFile)(process.execPath, [join(SRC, "index.mjs"), "get", "brand", "--file", "references/mood.png", "--out", "-"], {
      encoding: "buffer",
      env: { ...process.env, ...auth(origin) },
    });
    assert.ok(stdout.equals(PICTURE), "stdout is not the stored bytes alone");
    const json = JSON.parse((await runAsync(["get", "brand", "--file", "notes/brief.md", "--out", `${dir}/`, "--json"], auth(origin))).stdout);
    assert.equal(json.savedTo, join(dir, "brief.md"));
    assert.equal(json.bytes, Buffer.byteLength("# Brief — é\n"));
    assert.equal(json.file, undefined, "the JSON carries the file it saved");
    assert.equal(readFileSync(join(dir, "brief.md"), "utf8"), "# Brief — é\n");
  });
});

test("get --source --out saves the page under its own name, and a reading under the document's", async () => {
  await withServer(rpcOk({ id: "inv", version: "v3", sourceFile: "index.html", truncated: false, total: 14, source: "<p>Invoice</p>" }), async (origin) => {
    const dir = mkdtempSync(join(tmpdir(), "bikeshed-out-"));
    try {
      await runAsync(["get", "inv", "--source", "--out", `${dir}/`], auth(origin));
      assert.equal(readFileSync(join(dir, "index.html"), "utf8"), "<p>Invoice</p>");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  await withServer(rpcOk({ id: "inv", version: "v3", truncated: false, markdown: "# Invoice\n" }), async (origin) => {
    const dir = mkdtempSync(join(tmpdir(), "bikeshed-out-"));
    try {
      await runAsync(["get", "inv", "--out", `${dir}/`], auth(origin));
      assert.equal(readFileSync(join(dir, "inv.md"), "utf8"), "# Invoice\n");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// --- get --all: every file of a version, into a folder ------------------------

/** A zip as the deployment's packer writes one: deflated, unless `stored`; `spoil` breaks the first checksum. */
function versionZip(files, { stored = false, spoil = false } = {}) {
  const parts = [];
  const central = [];
  let at = 0;
  for (const [name, text] of files) {
    const data = Buffer.from(text);
    const body = stored ? data : deflateRawSync(data);
    const label = Buffer.from(name, "utf8");
    const crc = (crc32(data) ^ (spoil && at === 0 ? 1 : 0)) >>> 0;
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0);
    shared.writeUInt16LE(0x0800, 2);
    shared.writeUInt16LE(stored ? 0 : 8, 4);
    shared.writeUInt32LE(crc, 10);
    shared.writeUInt32LE(body.length, 14);
    shared.writeUInt32LE(data.length, 18);
    shared.writeUInt16LE(label.length, 22);
    const local = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), shared, label, body]);
    const offset = Buffer.alloc(14);
    offset.writeUInt32LE(at, 10);
    central.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 3]), shared, offset, label);
    parts.push(local);
    at += local.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, directory, end]);
}

const DESIGN_FILES = [
  ["DESIGN.md", "---\nname: Lido\n---\n"],
  ["components/navigation/menu.js", "// the menu\n".repeat(50)],
  ["assets/été.webp", PICTURE],
  ["_design/design.css", ":root{}"],
];

/** A deployment whose version v3 downloads as `zip`, and an empty folder to save into. */
async function withDownload(zip, body, answer) {
  const dir = mkdtempSync(join(tmpdir(), "bikeshed-all-"));
  try {
    await withServer(
      (req, res) => {
        if (!req.url.startsWith("/download/")) {
          return rpcOk({ id: "lido", title: "Lido", version: "v3", truncated: false, source: "x", agents: { path: "AGENTS.md", version: "v3", instructions: "Read poster.html first." } })(req, res);
        }
        return answer ? answer(req, res) : res.end(zip);
      },
      (origin, seen) => body(origin, dir, seen),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Every file under a folder, by path. */
const saved = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;

test("get --all --out saves every file of a version at its own path, deflated or stored, byte for byte", async () => {
  for (const stored of [false, true]) {
    await withDownload(versionZip(DESIGN_FILES, { stored }), async (origin, dir, seen) => {
      const to = join(dir, "lido");
      const { stdout, stderr } = await runAsync(["get", "lido", "--all", "--out", to], auth(origin));
      for (const [name, data] of DESIGN_FILES) assert.ok(readFileSync(join(to, name)).equals(Buffer.from(data)), `${name}, stored: ${stored}`);
      assert.equal(saved(to), DESIGN_FILES.length);
      assert.ok(seen.some((r) => r.url === "/download/lido/v3"), "read at the version get_document named");
      assert.match(stdout, /^Saved 4 files of lido v3 to /);
      assert.match(stderr, /Read poster\.html first\./, "its instructions come with it");
      assert.match(stderr, /_design\/ is what Bikeshed writes from a design/);
      const json = JSON.parse((await runAsync(["get", "lido", "--all", "--out", to, "--force", "--json"], auth(origin))).stdout);
      assert.deepEqual(json.files.map((f) => f.path), DESIGN_FILES.map(([name]) => name));
      assert.equal(json.version, "v3");
    });
  }
});

test("get --all saves nothing when a file is already there, without --force, and with it leaves every other file alone", async () => {
  await withDownload(versionZip(DESIGN_FILES), async (origin, dir) => {
    mkdirSync(join(dir, "assets"));
    writeFileSync(join(dir, "assets", "été.webp"), "mine");
    writeFileSync(join(dir, "notes.txt"), "mine too");
    await assert.rejects(runAsync(["get", "lido", "--all", "--out", dir], auth(origin)), (e) => e.code === 1 && /is already there; --force replaces it\. Nothing was saved/.test(e.stderr));
    assert.equal(saved(dir), 2, "it saved some files before it stopped");
    await runAsync(["get", "lido", "--all", "--out", dir, "--force"], auth(origin));
    assert.ok(readFileSync(join(dir, "assets", "été.webp")).equals(PICTURE));
    assert.equal(readFileSync(join(dir, "notes.txt"), "utf8"), "mine too");
  });
});

test("get --all refuses a path that leaves the folder, and saves nothing", async () => {
  for (const name of ["../out.txt", "/etc/out.txt", "a/../../out.txt", "a//b.txt", "a\\..\\b.txt"]) {
    await withDownload(versionZip([["ok.txt", "ok"], [name, "x"]]), async (origin, dir) => {
      const to = join(dir, "in");
      await assert.rejects(runAsync(["get", "lido", "--all", "--out", to], auth(origin)), (e) => e.code === 1 && /is not a path inside a folder\. Nothing was saved/.test(e.stderr), name);
      assert.equal(saved(dir), 0, name);
    });
  }
});

test("get --all never writes through a symbolic link in the folder, --force or not", async () => {
  await withDownload(versionZip([["assets/a.txt", "x"], ["b.txt", "x"]]), async (origin, dir) => {
    const to = join(dir, "in");
    const elsewhere = join(dir, "elsewhere");
    mkdirSync(to);
    mkdirSync(elsewhere);
    symlinkSync(elsewhere, join(to, "assets"));
    await assert.rejects(runAsync(["get", "lido", "--all", "--out", to, "--force"], auth(origin)), (e) => /is a symbolic link/.test(e.stderr));
    rmSync(join(to, "assets"));
    symlinkSync(join(elsewhere, "b.txt"), join(to, "b.txt"));
    await assert.rejects(runAsync(["get", "lido", "--all", "--out", to, "--force"], auth(origin)), (e) => /is there and is not a file/.test(e.stderr));
    assert.equal(saved(elsewhere), 0);
  });
});

test("get --all refuses a damaged download, and one it may not read, and saves nothing", async () => {
  await withDownload(versionZip(DESIGN_FILES, { spoil: true }), async (origin, dir) => {
    await assert.rejects(runAsync(["get", "lido", "--all", "--out", dir], auth(origin)), (e) => /checksum mismatch in DESIGN\.md.*Nothing was saved/.test(e.stderr));
    assert.equal(saved(dir), 0);
  });
  await withDownload(null, async (origin, dir) => {
    await assert.rejects(runAsync(["get", "lido", "--all", "--out", dir], auth(origin)), (e) => /failed \(404\)\. Nothing was saved/.test(e.stderr));
  }, (_req, res) => { res.statusCode = 404; res.end(); });
});

test("get --all follows a large version's link to storage, and leaves the token behind", async () => {
  let carried;
  const storage = createServer((req, res) => {
    carried = req.headers.authorization ?? null;
    res.end(versionZip(DESIGN_FILES, { stored: true }));
  });
  await new Promise((ready) => storage.listen(0, "127.0.0.1", ready));
  try {
    const to = `http://127.0.0.1:${storage.address().port}/big.zip`;
    await withDownload(null, async (origin, dir, seen) => {
      await runAsync(["get", "lido", "--all", "--out", dir], auth(origin));
      assert.equal(saved(dir), DESIGN_FILES.length);
      assert.equal(carried, null, "the token went to storage");
      // The premise: the deployment itself was sent it.
      assert.match(seen.find((r) => r.url.startsWith("/download/")).authorization, /^Bearer /);
    }, (_req, res) => { res.statusCode = 302; res.setHeader("Location", to); res.end(); });
  } finally {
    storage.close();
  }
});

test("get --all says a large download may still be being prepared when the server gives out, and not when it is refused", async () => {
  for (const [status, prepared] of [[500, true], [503, true], [504, true], [404, false]]) {
    await withDownload(null, async (origin, dir) => {
      const { stderr } = await runAsync(["get", "lido", "--all", "--out", dir], auth(origin)).then(() => assert.fail(`${status} succeeded`), (e) => e);
      assert.match(stderr, new RegExp(`failed \\(${status}\\)\\. Nothing was saved\\.`));
      assert.equal(/still be being prepared.*again in a few minutes/.test(stderr), prepared, `${status}: ${stderr}`);
      assert.equal(saved(dir), 0);
    }, (_req, res) => { res.statusCode = status; res.end(); });
  }
});

test("get --all needs a folder to save into, and takes neither --file nor --source", () => {
  for (const [args, message] of [
    [["get", "lido", "--all"], /usage: bikeshed get <id> --all --out <dir>/],
    [["get", "lido", "--all", "--out", "-"], /usage: bikeshed get <id> --all --out <dir>/],
    [["get", "lido", "--all", "--out", "a", "--source"], /leave out --file and --source/],
    [["get", "lido", "--all", "--out", "a", "--file", "b"], /leave out --file and --source/],
  ]) {
    assert.throws(() => run(args, offline), (e) => e.status === 1 && message.test(e.stderr), args.join(" "));
  }
});

test("--out and --force are get's alone, --force needs --out, and --out - takes no --json", () => {
  for (const [args, message] of [
    [["get", "plan", "--force"], /--force replaces the file --out names: give --out/],
    [["get", "plan", "--out", "-", "--json"], /--out - writes the file to stdout, where --json would go/],
    [["list", "--out", "a"], /--out is not supported by list/],
    [["publish", "a.md", "--force"], /--force is not supported by publish/],
    [["get", "plan", "--out"], /usage: bikeshed get <id> \[--file <path>\] --out <file\|dir\|->/],
  ]) {
    assert.throws(() => run(args, offline), (e) => e.status === 1 && message.test(e.stderr), args.join(" "));
  }
});

test("an unknown option is refused before anything is sent, never read as a stray argument", async () => {
  // Before 0.25 an undeclared option parsed as `true` and its value as a
  // positional, so `publish page.md --temlate invoice` published page.md as a
  // plain document and exited 0.
  await withServer(jsonOk({ docId: "x", versionId: "v1" }), async (origin, seen) => {
    const cases = [
      [["publish", "page.md", "--temlate", "invoice"], "--temlate"],
      [["list", "--frob"], "--frob"],
      [["-x"], "-x"],
      [["get", "plan", "--files=a.md"], "--files"],
    ];
    for (const [args, option] of cases) {
      await assert.rejects(runAsync(args, auth(origin)), (e) => {
        assert.equal(e.code, 1, args.join(" "));
        assert.equal(e.stderr, `error: unknown option ${option}; see bikeshed --help\n`);
        return true;
      });
    }
    assert.equal(seen.length, 0);
  });
});

test("every option --help names still parses, and -h is --help", () => {
  const usage = run(["--help"]);
  const named = [...new Set([...usage.matchAll(/(?<![\w-])--([a-z][a-z-]*)/g)].map((m) => m[1]))];
  assert.ok(named.length > 30, "the options did not parse out of --help");
  for (const flag of named) {
    // A value it may take, then --help: refused as unknown, it would exit 1.
    assert.equal(run([`--${flag}`, "x", "--help"]), usage, `--${flag} is in --help but is refused`);
  }
  assert.equal(run(["-h"]), usage);
});

test("a template or design flag on a command that would ignore it is refused", () => {
  for (const [args, flag] of [[["fork", "plan", "--template", "t"], "template"], [["update", "plan", "p.md", "--design", "acme"], "design"], [["list", "--space", "templates"], "space"], [["comments", "plan", "--file", "a.md"], "file"], [["fork", "plan", "--note", "n"], "note"]]) {
    assert.throws(() => run(args, offline), (e) => e.status === 1 && new RegExp(`--${flag} is not supported by ${args[0]}`).test(e.stderr), args.join(" "));
  }
});

test("--help states the rule on AGENTS.md word for word, under its own heading", () => {
  // The canonical text is TypeScript in the functions package; this package
  // ships alone, so it carries a copy, and the copy is held to it here.
  const source = readFileSync(join(SRC, "..", "..", "functions", "src", "lib", "agentsRule.ts"), "utf8");
  const declaration = source.match(/export const AGENTS_RULE =([\s\S]*?);\n/);
  assert.ok(declaration, "AGENTS_RULE was not found");
  const rule = [...declaration[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`)).join("");
  assert.match(rule, /^AGENTS\.md comes first\. .* reveal anything\.$/);
  const paragraph = run(["--help"]).match(/\nInstructions for agents\n((?: {2}\S.*\n)+)\n/);
  assert.ok(paragraph, "no paragraph headed Instructions for agents");
  // Wrapped to the help's width; the words, and only they, are the rule's.
  assert.equal(paragraph[1].replace(/\s+/g, " ").trim(), rule);
  for (const line of paragraph[1].trimEnd().split("\n")) assert.ok(line.length <= 78, `too wide: ${line}`);
});
