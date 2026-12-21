# 0063 — An agent sends its pictures as files, not as text

**Status** Accepted · **Spec** §2, §19, §24 · **Builds on** [0037](0037-a-pages-files-sit-beside-it.md) (a page's files beside it), [0038](0038-large-media-go-straight-to-storage.md) (sessions straight to Storage)

## Context

An agent publishing a person's photographs through the connector said: "The connector only takes images as text written into the call itself, so I'll shrink the photos as far as clarity allows, upload them in batches, and check each file's hash after upload."

It had read the tools correctly. `files` was the only way in over MCP, and a binary there is base64. The model writes every character: about 133,000 for a photograph of 100 KB, and one wrong character corrupts the file. So the person's pictures lost quality, each batch made a version, and the agent checked hashes because it had reason to. The skill's advice was to publish the folder with the CLI, which needs a sign-in of its own that an agent holding only the connector does not have.

MCP 2026-07-28 gives a client no way to hand a tool a file. Its tools, resources and changelog pages define binary content in results only, as base64.

The rest already existed. `POST /media` opens a create-only session of a declared length on an object of the caller's own (ADR 0038), and `publishNewDocument` and `reviseDocument` both take staged uploads. Only the MCP tools never offered it.

## Decision

1. **`open_uploads` opens the sessions `POST /media` opens.** It takes 1 to 20 `{path, size}`, and the document's `id` when it exists, and answers an `uploadUrl` and an `upload` id for each. What may be sent, and who may send it to a document, is judged by the same functions (`checkSessionRequest`, `stagingRefusal`). Every file is checked before any session opens. Twenty, because each address is long and the model repeats it to its shell.
2. **`publish_document` and `update_document` take `uploads`,** the ids, beside `files`. They are read and checked as an HTTP publish's are (`readStaged`), and however many are named, they make one version. A path sent twice, in `files` and `uploads` or in two uploads, is refused rather than letting one win.
3. **The result says what arrived.** `uploaded` gives each path, size and SHA-256, so an agent compares hashes without reading anything back.
4. **A blocked agent is told what to do, not left to shrink pictures.** The answer's `ifBlocked` names the address its shell needs. The person can have it allowed, or drop the files on the open document. Such a page references its pictures by bare name, because a loose file the document lacks lands at its top (SPEC §24).
5. **`files` keeps taking base64,** for an icon or a font, and its description sends pictures elsewhere.
6. **A document made from a template takes no uploads in the same call.** `useTemplate` has no staged files. The refusal says to make the document first, then update it.

## Consequences

- An agent with a shell and network, such as a coding agent, sends photographs and films as they are, up to 200 MB each, with no second sign-in.
- **It does not reach every agent.** Read on 2026-12-21, claude.ai's help page lists package registries and GitHub among the addresses its sandbox may reach by default, and not `storage.googleapis.com`. A Team or Enterprise owner can add an address; whether a person on their own plan can was not confirmed. A host with no shell cannot use this at all. Both have only the advice in point 4.
- **An upload address, a bearer secret, now enters a model's context** and whatever transcript its host keeps. It can write one object, once, of a declared size and type, under the caller's own staging prefix, for as long as Storage keeps the session. It reads nothing, and what it wrote reaches a document only when the same account names it in a publish. The server never logs it, and a tool call is measured by its name and outcome, never by its arguments or its answer.
- `mcp` runs for up to 300 s, as `createDoc` does, because it now hashes what was uploaded. Hosting still cuts the caller off at 60 s; the version lands, and a retry is `deduped`.
- A design's staged files are stored before it is compiled, because compiling reads the graphics its `effects.css` names. A refused revision can leave one stored and unnamed, as ADR 0036 already accepts.
- One more tool in every connection's list. Splitting it from the publish is what lets a refusal come before any byte is sent.

## Rejected

- **Fetching a picture from an address the agent gives.** The server would request addresses a stranger chose, and these pictures are on a disk, not on the web.
- **Taking the bytes at our own address.** A sandbox would have to allow that one too, and it would put large files back through a function, which ADR 0038 ended.
- **Raising the 10 MB `files` cap.** The limit that hurts is what a model can write, not what the server takes.

## What would change this

- MCP gaining a file input that hosts support. Then the host sends the file, and `open_uploads` goes.
- Agents that can reach the address still sending pictures as base64, or as a version for each batch. Then the tool's description is failing, and `files` stops taking the larger pictures.
- An address leaking and being used. Then it is made useless sooner, by a shorter life than Storage's.
