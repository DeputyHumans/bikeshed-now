# 0051 — MCP answers both revisions, and serves its skills

**Status** Accepted · **Spec** §8, §19

## Context

Bikeshed has five skills (`claude-plugin/skills/`), reaching an agent through the plugin marketplace, the `/skills/` downloads and `bikeshed skills install`. An agent that only connects to `/mcp`, through a claude.ai connector, ChatGPT or Claude Code without the plugin, never sees them, and they are the long form of what the tools do.

The MCP Skills extension (SEP-2640, `io.modelcontextprotocol/skills`, Beta, ext-skills v0.1.0 of 2026-11-20) lets a server hand its skills over: `skills/list` names each one with every file's digest and size, `resources/read` returns a file, and a host loads a skill only when it is needed. Claude Code loads them from 2.1.331 (public beta, changelog 2.1.332, 2026-11-25), shown as `server:skill`. It does so only with a server that answers MCP 2026-07-28: it asks each HTTP server whether it supports that revision, and the extension declares support in `server/discover`, which 2026-07-28 added. `/mcp` answered 2025-06-18 alone.

2026-07-28 is stateless: no `initialize`, no session, the revision in every request's `_meta` and in standard headers. That is what this server already was (ADR 0009). The specification lets one endpoint answer both revisions.

## Decision

**Both revisions on `/mcp`, chosen per request.** A request whose `_meta` names 2026-07-28 is answered by that revision: `server/discover`, `resultType` and serverInfo on every result, cache hints on the cacheable ones, the standard headers enforced, 404 for a method it lacks. Anything else, and every `initialize`, is answered as 2025-06-18 always was. SPEC §19 has the table.

**The skills as resources, in both.** Every file is `skill://<name>/<path>`. `skills/list` and `skills/get` give each skill's frontmatter and its complete file list with `sha256:` digests and sizes, and `resources/list` lists every file, so a host without the extension can still read them with its resource tools. No `resources/directory/read`: the file list is already complete in every entry.

**The extension is declared only in `server/discover`.** Its specification is written against 2026-07-28 and declares support there; no host reads it from `initialize`, and a key 2025-06-18 never defined is a risk to every client on that path for no reader. `initialize` gains `resources` and nothing else.

**The function carries its own copy.** Cloud Functions uploads `functions/` alone, so `tools/build-agents.mjs` writes `functions/src/generated/skills.ts`, each file as `app/public/skills/` holds it, and `check:agents` byte-compares it. The function stamps it with `publicOrigin()`, so a skill read over MCP is the file `/skills/` serves from the same deployment, with the same digest, and names the address the tools return.

**The rollback is one line.** The supported revisions are one constant. Without 2026-07-28 in it, every modern request is refused with `-32022` naming 2025-06-18, which a client following the specification retries on. A person can do the same for one Claude Code with `MCP_PROTOCOL_NEGOTIATION=legacy`.

## Consequences

- Once `/mcp` answers a modern request, a client caches that for the origin, so every Claude Code user's tool traffic moves to the 2026-07-28 path, not only skills. A client that sends the revision without its headers fails every call with 400; each refusal is logged with its reason.
- Two copies of a skill can reach one agent: the plugin's `bikeshed:bs-publish` and the connector's. They are the same text, and a host keeps them apart by origin.
- A host approves a skill against its digests, so every release that changes a skill's text asks again where approval is manual.
- The emulator proves the shapes, the bytes and the refusals, and a real Claude Code against a local stack proves the headers it sends. Whether Anthropic turns skills on for this deployment's connector during the beta is known only in production.

## What would change this

- **Drop 2025-06-18** when the hosts that matter all speak 2026-07-28.
- **Withdraw the extension, or change it**, if its Beta changes incompatibly, or if hosts stop reading it. The skills stay on `/skills/` and in the plugin either way.
- **Declare `directoryRead`** if a skill gains a directory too large to list, which the 400 KB a skill that Claude Code takes makes unlikely.
