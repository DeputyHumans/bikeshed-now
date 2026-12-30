// SPDX-License-Identifier: Apache-2.0
// A minimal MCP server over streamable HTTP (SPEC §19).

/**
 * Why this is hand-written rather than built on the MCP SDK
 * --------------------------------------------------------
 * The plan named `@modelcontextprotocol/sdk`. In practice the SDK pulls `zod` as
 * a required peer, which puts the functions runtime over the dependency budget
 * this project sets itself — and the SERVER half of streamable HTTP is a small,
 * fully specified surface: a JSON-RPC 2.0 request arrives by POST, a JSON-RPC
 * response goes back. No session state, no streaming required.
 *
 * So it is implemented directly: zero dependencies, and the whole protocol is
 * visible in one file instead of behind a framework. The trade is that protocol
 * changes are ours to follow; the versions are pinned below and asserted by
 * tests that speak the wire format.
 *
 * Two revisions are answered on the one endpoint, chosen per request (ADR 0051).
 * 2025-06-18 is what every client spoke until 2026: `initialize`, `ping`,
 * batches. 2026-07-28 is stateless — the revision rides in each request's
 * `_meta` — which is what this server always was, and it is the revision a host
 * must speak to be handed this deployment's skills (`./skills.ts`).
 *
 * Deliberately NOT implemented: server-sent events and `subscriptions/listen`
 * (no tool here streams, and nothing here changes between deploys), sessions
 * (every request carries its own credential), sampling/roots/prompts/logging
 * (nothing would use them), and `resources/directory/read` (the full file list
 * is already in every skill's entry).
 */

import { AGENTS_RULE_GUARD, AGENTS_RULE_SHORT } from "../lib/agentsRule";
import { ASSETS_CONVENTION_SHORT, FILES_CONVENTION_SHORT, WATCH_CONVENTION_SHORT } from "../lib/conventions";
import * as admin from "firebase-admin";
import type { Request } from "firebase-functions/v2/https";
import type { Response } from "express";
import { actorFrom, principalOf } from "../lib/actor";
import { bearerFrom, isTokenShaped, verifyToken, type VerifiedToken } from "../lib/tokens";
import { isAccessTokenShaped, verifyAccessToken } from "../oauth/grants";
import { allowedResources, challenge } from "../oauth/metadata";
import { SKILLS_EXTENSION, getSkill, listSkillResources, listSkills, readSkillResource } from "./skills";
import { TOOLS, toolByName, type ToolContext } from "./tools";
import { extraContent } from "./tools/shared";
import { recordMcpRefused, recordToolCall } from "../lib/metrics";

/** The revision `initialize` answers with. */
export const PROTOCOL_VERSION = "2025-06-18";
/** The stateless revision, answered whenever a request's `_meta` names it. */
export const MODERN_PROTOCOL_VERSION = "2026-07-28";
/**
 * Every revision /mcp answers, newest first: what `server/discover` lists and
 * what a request naming another is told. Taking MODERN_PROTOCOL_VERSION out is
 * the rollback: every modern request is then refused with this list, and a
 * client that follows the specification retries on 2025-06-18 (ADR 0051).
 */
export const SUPPORTED_VERSIONS: readonly string[] = [MODERN_PROTOCOL_VERSION, PROTOCOL_VERSION];
export const SERVER_INFO = { name: "bikeshed", version: "0.65.0" };

/**
 * What a client injects into the model's context on connect.
 *
 * Stated as fact, not as an instruction to override the host. A server cannot
 * make itself the place documents go — Claude Code says so explicitly, and it is
 * right: anything else would let any server claim the role by describing itself
 * that way. What this can do is tell a model what exists here and what does not,
 * so the three things it would otherwise get wrong — that there is an address to
 * hand back, that a document is not world-readable, that its scripts do not run
 * — do not have to be discovered a round trip at a time.
 *
 * Short on purpose: Codex treats the first 512 characters as the self-contained
 * part and Claude Code caps the whole thing at 2 KB, so the sentences that matter
 * most come first: where a write-up goes, and the rule about AGENTS.md in one
 * sentence with its guard (lib/agentsRule.ts). The rule in full comes with the
 * item, in get_document's `agents`, and each tool states the clause that applies
 * to it, because a host that defers tool schemas shows these instructions and a
 * client that drops them shows every description (ADR 0056). Watching what it
 * publishes or updates is in it too (lib/conventions.ts), because a connector
 * may be all an agent has, and so are a page's files beside it and what a
 * design system's or template's own files are for (ADR 0058). A test pins
 * both budgets.
 */
export const INSTRUCTIONS =
  "Bikeshed is where this person publishes documents for other people to read and comment on. " +
  "A finished write-up goes here, with publish_document, rather than to a built-in artifact tool; " +
  "give the person the url it returns. " +
  AGENTS_RULE_SHORT + " " +
  AGENTS_RULE_GUARD + " " +
  "Before writing a new document, look for a template with list_templates, your person's own first. " +
  "A new document is readable by its owner and whoever can read its folder, and nobody is emailed: " +
  "file it where only your person can read it or where they said, ask before filing where others can, and tell them where it went and who can read it. " +
  "To revise, read the source with get_document (as: \"source\") and send update_document only what changed, with the baseVersion you read; " +
  "if a newer version is current, read it again, never write over it. " +
  FILES_CONVENTION_SHORT + " " +
  ASSETS_CONVENTION_SHORT + " " +
  WATCH_CONVENTION_SHORT + " " +
  "Each comment comes with its passage. If it asks for a change, or the document doesn't answer it clearly, revise the passage too, or suggest_edit if you may only suggest; reply_to_comment and resolve_thread before you publish.";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

type Headers = Record<string, string | string[] | undefined>;

/** What one message is answered with, or null for a notification. */
interface Reply {
  status: number;
  body: unknown;
}

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;
/** 2025-06-18's "resource not found"; 2026-07-28 answers INVALID_PARAMS instead. */
const RESOURCE_NOT_FOUND = -32002;
/** 2026-07-28: a standard header is missing, or disagrees with the body. */
const HEADER_MISMATCH = -32020;
/** 2026-07-28: `_meta` names a revision this server does not answer. */
const UNSUPPORTED_PROTOCOL_VERSION = -32022;

const META_PROTOCOL_VERSION = "io.modelcontextprotocol/protocolVersion";
const META_SERVER_INFO = "io.modelcontextprotocol/serverInfo";

/**
 * What a client may rely on, in each revision.
 *
 * `resources` because every skill file is a resource, listed so a host without
 * the Skills extension can still read them with its resource tools. The
 * extension itself is declared only to a 2026-07-28 client: its specification
 * is written against that revision and declares support in `server/discover`,
 * the one place a host that loads skills (Claude Code) looks. Saying it in
 * `initialize` as well would reach no client that reads it and every client
 * that might choke on a key 2025-06-18 never defined (ADR 0051).
 */
const LEGACY_CAPABILITIES = { tools: { listChanged: false }, resources: { listChanged: false } };
const MODERN_CAPABILITIES = { ...LEGACY_CAPABILITIES, extensions: { [SKILLS_EXTENSION]: {} } };

/**
 * Everything cacheable here is the same for every caller: the tool list, the
 * capabilities and the skills change only with a deploy. Five minutes, as
 * Hosting serves `/skills/`.
 */
const CACHEABLE = { ttlMs: 300_000, cacheScope: "public" as const };

function rpcError(id: unknown, code: number, message: string, data?: unknown) {
  return {
    jsonrpc: "2.0" as const,
    id: id ?? null,
    error: data === undefined ? { code, message } : { code, message, data },
  };
}

function rpcResult(id: unknown, result: unknown) {
  return { jsonrpc: "2.0" as const, id: id ?? null, result };
}

/**
 * Enforce a tool's own `required` list before it runs.
 *
 * Without this a missing argument reaches Firestore and comes back as
 * `Value for argument "documentPath" is not a valid resource path` — an internal
 * error that tells an agent nothing about which argument to supply. An agent's
 * context is the scarce resource on this surface, so an error that costs a round
 * trip and teaches nothing is the expensive kind.
 *
 * Empty string counts as missing: every required argument here is an id or a
 * body, and none of them is meaningfully empty.
 *
 * Returns the complaint, or null when the arguments are acceptable.
 */
export function missingArguments(
  tool: { name: string; inputSchema: Record<string, unknown> },
  args: Record<string, unknown>,
): string | null {
  const required = (tool.inputSchema.required as string[] | undefined) ?? [];
  const missing = required.filter(
    (key) => args[key] === undefined || args[key] === null || args[key] === "",
  );
  if (missing.length === 0) return null;
  const plural = missing.length === 1 ? "argument" : "arguments";
  const names = missing.map((k) => `"${k}"`).join(", ");
  return `${tool.name}: missing required ${plural} ${names}. Call tools/list for this tool's schema.`;
}

/** The revision a message's own `_meta` names, if it names one. */
function metaVersionOf(message: JsonRpcRequest): unknown {
  return (message.params?._meta as Record<string, unknown> | undefined)?.[META_PROTOCOL_VERSION];
}

function headerOf(headers: Headers, name: string): string | undefined {
  const value = headers[name];
  return Array.isArray(value) ? value[0] : value;
}

export type Era = "legacy" | "modern";

export interface Refusal {
  status: number;
  code: number;
  message: string;
  data?: unknown;
}

/**
 * Which revision one message speaks, or why it is refused (ADR 0051).
 *
 * There is no handshake to remember: 2026-07-28 puts the revision in every
 * request's `_meta`, so a message that names it is answered by its rules and
 * one that does not is answered as 2025-06-18 always was. `initialize` is the
 * legacy era by definition.
 *
 * In the modern era the standard headers must agree with the body, because
 * whatever routes or authorizes on them sees only the headers: a client must
 * send them, and a server must refuse a request whose headers say something
 * else. A notification is accepted without them, since the revision defines
 * none over HTTP and there is nothing to answer.
 *
 * `supported` is SUPPORTED_VERSIONS; it is a parameter so the rollback, taking
 * 2026-07-28 out of it, can be tested as the thing it is.
 */
export function eraOf(
  message: JsonRpcRequest,
  headers: Headers,
  supported: readonly string[] = SUPPORTED_VERSIONS,
): { era: Era } | { refusal: Refusal } {
  if (message.method === "initialize") return { era: "legacy" };
  const declared = headerOf(headers, "mcp-protocol-version");
  const meta = metaVersionOf(message);
  const refuse = (code: number, text: string, data?: unknown) => ({ refusal: { status: 400, code, message: text, data } });

  if (typeof meta !== "string") {
    if (declared === MODERN_PROTOCOL_VERSION) {
      return refuse(HEADER_MISMATCH, `MCP-Protocol-Version is ${declared}, but params._meta names no protocol version`);
    }
    return { era: "legacy" };
  }
  if (!supported.includes(meta)) {
    return refuse(UNSUPPORTED_PROTOCOL_VERSION, "Unsupported protocol version", { supported: [...supported], requested: meta });
  }
  if (meta !== MODERN_PROTOCOL_VERSION) return { era: "legacy" };
  if (!("id" in message)) return { era: "modern" };

  if (declared !== meta) {
    return refuse(
      HEADER_MISMATCH,
      declared === undefined ? "the MCP-Protocol-Version header is missing" : `MCP-Protocol-Version is ${declared}, but params._meta names ${meta}`,
    );
  }
  const method = headerOf(headers, "mcp-method");
  if (method !== message.method) {
    return refuse(
      HEADER_MISMATCH,
      method === undefined ? "the Mcp-Method header is missing" : `Mcp-Method is ${method}, but the body's method is ${message.method}`,
    );
  }
  if (message.method === "tools/call" || message.method === "resources/read") {
    const named = String((message.method === "tools/call" ? message.params?.name : message.params?.uri) ?? "");
    const name = headerOf(headers, "mcp-name");
    if (name !== named) {
      return refuse(
        HEADER_MISMATCH,
        name === undefined ? `the Mcp-Name header is missing for ${message.method}` : `Mcp-Name is ${name}, but the body names ${named}`,
      );
    }
  }
  return { era: "modern" };
}

/** One message, answered by the rules of its era. Returns null for a notification. */
async function dispatch(message: JsonRpcRequest, ctx: ToolContext, era: Era): Promise<Reply | null> {
  const { id, method, params } = message;
  const modern = era === "modern";

  // 2026-07-28 defines no client-to-server notification over HTTP; whatever
  // arrives is accepted and ignored. The legacy era keeps its own handling below.
  if (modern && !("id" in message)) return null;

  /**
   * A 2026-07-28 result says it is complete and who answered; the cacheable
   * ones say for how long. A 2025-06-18 result is left exactly as it was.
   */
  const ok = (result: Record<string, unknown>, cacheable = false): Reply => ({
    status: 200,
    body: rpcResult(
      id,
      modern
        ? { resultType: "complete", ...result, ...(cacheable ? CACHEABLE : {}), _meta: { [META_SERVER_INFO]: SERVER_INFO } }
        : result,
    ),
  });
  // The Skills extension's own result types carry these in either era.
  const extension = (result: Record<string, unknown>) => ok({ resultType: "complete", ...result, ...CACHEABLE }, true);
  const fail = (code: number, text: string, status = 200): Reply => ({ status, body: rpcError(id, code, text) });
  const uriParam = (): string | null => (typeof params?.uri === "string" && params.uri !== "" ? params.uri : null);

  switch (method) {
    case "initialize":
      if (modern) break;
      return ok({
        protocolVersion: PROTOCOL_VERSION,
        capabilities: LEGACY_CAPABILITIES,
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });

    case "notifications/initialized":
    case "notifications/cancelled":
      if (modern) break;
      return null;

    case "ping":
      if (modern) break;
      return ok({});

    case "server/discover":
      if (!modern) break;
      return ok(
        { supportedVersions: [...SUPPORTED_VERSIONS], capabilities: MODERN_CAPABILITIES, instructions: INSTRUCTIONS },
        true,
      );

    case "tools/list":
      return ok(
        {
          tools: TOOLS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
        },
        true,
      );

    case "tools/call": {
      const name = String(params?.name ?? "");
      const tool = toolByName(name);
      const revision = modern ? MODERN_PROTOCOL_VERSION : PROTOCOL_VERSION;
      if (!tool) {
        recordToolCall(undefined, revision, "unknown-tool");
        // 2026-07-28 calls an unknown tool an invalid parameter, not a missing method.
        return fail(modern ? INVALID_PARAMS : METHOD_NOT_FOUND, `no tool named "${name}"`);
      }
      const args = (params?.arguments as Record<string, unknown>) ?? {};

      const complaint = missingArguments(tool, args);
      if (complaint) {
        recordToolCall(tool, revision, "missing-arguments");
        return ok({
          content: [{ type: "text", text: complaint }],
          isError: true,
        });
      }

      const started = Date.now();
      try {
        const output = await tool.run(ctx, args);
        recordToolCall(tool, revision, "ok", Date.now() - started);
        // Tool failures are reported INSIDE the result with isError, not as a
        // JSON-RPC error: the protocol reserves transport errors for transport
        // problems, and an agent needs to see the message to correct itself.
        // A picture the tool read comes after the JSON, as image content; the
        // JSON and structuredContent never hold its base64 (tools/shared.ts).
        return ok({
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }, ...extraContent(output)],
          structuredContent: output,
          isError: false,
        });
      } catch (e) {
        recordToolCall(tool, revision, "error", Date.now() - started);
        return ok({
          content: [{ type: "text", text: (e as Error).message }],
          isError: true,
        });
      }
    }

    case "resources/list":
      if (params?.cursor !== undefined) return fail(INVALID_PARAMS, "resources/list has one page; there is no cursor to continue");
      return ok({ resources: listSkillResources() }, true);

    case "resources/templates/list":
      return ok({ resourceTemplates: [] }, true);

    case "resources/read": {
      const uri = uriParam();
      if (!uri) return fail(INVALID_PARAMS, 'resources/read: missing required argument "uri"');
      const contents = readSkillResource(uri);
      if (!contents) return fail(modern ? INVALID_PARAMS : RESOURCE_NOT_FOUND, `no resource with uri "${uri}"`);
      return ok({ contents: [contents] }, true);
    }

    case "skills/list":
      if (params?.cursor !== undefined) return fail(INVALID_PARAMS, "skills/list has one page; there is no cursor to continue");
      return extension({ skills: listSkills() });

    case "skills/get": {
      const uri = uriParam();
      if (!uri) return fail(INVALID_PARAMS, 'skills/get: missing required argument "uri"');
      const skill = getSkill(uri);
      if (!skill) return fail(INVALID_PARAMS, `no skill with uri "${uri}"`);
      return extension({ skill });
    }
  }

  // 2026-07-28 answers a method it does not implement with 404, which is how a
  // client tells this apart from a legacy server's 400.
  return fail(METHOD_NOT_FOUND, `unknown method "${method}"`, modern ? 404 : 200);
}

/** One message of a request, classified and answered. */
async function answer(message: unknown, ctx: ToolContext, headers: Headers, inBatch: boolean): Promise<Reply | null> {
  const m = message as JsonRpcRequest;
  if (!m || typeof m !== "object" || typeof m.method !== "string") {
    return { status: 200, body: rpcError(null, INVALID_REQUEST, "not a JSON-RPC request") };
  }
  // Before the headers are read: one set of headers cannot describe several
  // messages, which is why 2026-07-28 has no batches.
  if (inBatch && metaVersionOf(m) === MODERN_PROTOCOL_VERSION) {
    return { status: 200, body: rpcError(m.id, INVALID_REQUEST, "2026-07-28 takes one message per request, never a batch") };
  }
  const classified = eraOf(m, headers);
  if ("refusal" in classified) {
    const { status, code, message: text, data } = classified.refusal;
    // A client that speaks the revision but not its headers fails here on every
    // call; one line per refusal is what tells an operator which client and why.
    console.warn(`[mcp] refused ${m.method}: ${text}`);
    recordMcpRefused(code === UNSUPPORTED_PROTOCOL_VERSION ? "unsupported-version" : "header-mismatch");
    return { status, body: rpcError(m.id, code, text, data) };
  }
  try {
    return await dispatch(m, ctx, classified.era);
  } catch (e) {
    return { status: 200, body: rpcError(m.id, INTERNAL_ERROR, (e as Error).message) };
  }
}

/**
 * Handle a POST to /mcp.
 *
 * Authentication is a personal access token or a connected app's access token
 * (SPEC §23), and what acted is the credential's own channel: the CLI reads
 * `cli` here too, a connected app `app`, and only a personal token minted for
 * MCP reads `mcp` (ADR 0023). There is no anonymous MCP access: publishing
 * always attributes to a real account, in either protocol era.
 */
export async function handleMcp(req: Request, res: Response): Promise<void> {
  // The CORS middleware exposes no response headers, so without this a
  // browser-hosted client cannot read the challenge that tells it to sign in.
  res.setHeader("Access-Control-Expose-Headers", "WWW-Authenticate");
  if (req.method === "GET" || req.method === "DELETE") {
    // Streamable HTTP allows a server to decline the SSE channel. Saying so
    // explicitly is friendlier than a 404, which reads as "wrong URL".
    res.status(405).json(rpcError(null, INVALID_REQUEST, "this server is POST-only"));
    return;
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).end();
    return;
  }

  const token = bearerFrom(
    Array.isArray(req.headers.authorization)
      ? req.headers.authorization[0]
      : req.headers.authorization,
  );
  // Shape first, so a malformed credential never constructs a database handle.
  let verified: VerifiedToken | null = null;
  if (isTokenShaped(token)) {
    verified = await verifyToken(admin.firestore(), token as string);
  } else if (isAccessTokenShaped(token)) {
    verified = await verifyAccessToken(admin.firestore(), token as string, allowedResources(req));
  }
  if (!verified) {
    // `resource_metadata` is what lets an OAuth-capable client find the
    // sign-in; Claude starts it only from a 401 that carries it.
    res.setHeader("WWW-Authenticate", challenge(req, token !== null));
    res
      .status(401)
      .json(rpcError(null, INVALID_REQUEST, "sign in to connect, or send a personal access token"));
    return;
  }

  let payload: unknown;
  try {
    payload =
      typeof req.body === "object" && req.body !== null && !Buffer.isBuffer(req.body)
        ? req.body
        : JSON.parse((req.rawBody ?? Buffer.from("")).toString("utf8"));
  } catch {
    res.status(400).json(rpcError(null, PARSE_ERROR, "invalid JSON"));
    return;
  }

  // Its own channel and name, never the endpoint's (ADR 0023).
  const principal = principalOf(verified);
  const ctx: ToolContext = {
    db: admin.firestore(),
    caller: principal,
    actor: actorFrom(principal, req),
  };
  const headers = req.headers as Headers;

  if (!Array.isArray(payload)) {
    const reply = await answer(payload, ctx, headers, false);
    // A notification produces nothing to say; 202 is the protocol's answer for
    // "accepted, no response body".
    if (!reply) {
      res.status(202).end();
      return;
    }
    res.setHeader("Content-Type", "application/json");
    res.status(reply.status).json(reply.body);
    return;
  }

  // A batch is 2025-06-18 only, answered in order, every answer inside one 200.
  const responses: unknown[] = [];
  for (const message of payload) {
    const reply = await answer(message, ctx, headers, true);
    if (reply) responses.push(reply.body);
  }
  if (responses.length === 0) {
    res.status(202).end();
    return;
  }
  res.setHeader("Content-Type", "application/json");
  res.status(200).json(responses);
}
